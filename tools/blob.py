# Bloc binaire compact embarqué dans la page (T11) : transformations réversibles par segment, puis deflate brut et base64.
# Décodé au chargement par client/src/blob.ts (même format). Un segment = [octet de début, nombre de valeurs, bits (8 ou 16),
# composantes entrelacées k, delta (0/1), octet de début d'une référence déjà décodée ou -1] :
#  - les valeurs sont rangées par composante (tous les x, puis tous les y…), en zigzag (petits entiers signés → petits entiers positifs) ;
#  - delta : chaque valeur moins la précédente de la même composante (modulo 2^bits) ;
#  - référence : on soustrait d'abord la valeur au même rang dans un tableau de même forme (le même corps d'un autre profil) ;
#  - 16 bits : les octets faibles de tout le segment, puis les octets forts.
# Le tampon décodé a exactement la disposition d'origine : les décalages des métadonnées ne changent pas.
import base64, zlib, numpy as np

def _fwd(buf, o, n, bits, k, delta, ref):
    dt = np.uint16 if bits == 16 else np.uint8; mod = 1 << bits
    v = np.frombuffer(buf, dt, n, o).astype(np.int64).reshape(-1, k)
    if ref >= 0: v = v - np.frombuffer(buf, dt, n, ref).astype(np.int64).reshape(-1, k)
    if delta: v = np.diff(v, axis=0, prepend=0)
    v = ((v + mod // 2) % mod) - mod // 2                    # entier signé
    z = ((v << 1) ^ (v >> (bits - 1))) % mod                 # zigzag
    z = z.T.reshape(-1).astype(dt)
    return np.concatenate([z.view(np.uint8)[0::2], z.view(np.uint8)[1::2]]).tobytes() if bits == 16 else z.tobytes()

def pack(buf, segs):
    """buf : octets d'origine ; segs : [(o, n, bits, k, ref)] — delta choisi segment par segment (le plus petit après deflate).
    Rend (texte base64, segments finaux, taille décodée, CRC-32 du tampon d'origine : contrôlé par les tests)."""
    out = bytearray(buf); final = []
    for o, n, bits, k, ref in segs:
        best = min((len(zlib.compress(_fwd(buf, o, n, bits, k, d, ref), 9)), d) for d in (0, 1))[1]
        out[o:o + n * bits // 8] = _fwd(buf, o, n, bits, k, best, ref); final.append([o, n, bits, k, best, ref])
    c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); z = c.compress(bytes(out)) + c.flush()
    assert unpack(z, final, len(buf)) == bytes(buf), 'bloc : aller-retour inexact'
    return base64.b64encode(z).decode(), final, len(buf), zlib.crc32(bytes(buf))

def unpack(z, segs, size):
    """Décodage de contrôle, identique à client/src/blob.ts."""
    raw = zlib.decompress(z, -15); out = bytearray(raw)
    for o, n, bits, k, delta, ref in segs:
        dt = np.uint16 if bits == 16 else np.uint8; mod = 1 << bits
        b = np.frombuffer(raw, np.uint8, n * bits // 8, o)
        z_ = (b[:n].astype(np.int64) | (b[n:].astype(np.int64) << 8)) if bits == 16 else b.astype(np.int64)
        d = (z_ >> 1) ^ -(z_ & 1); v = d.reshape(k, -1).T
        if delta: v = np.cumsum(v, axis=0)
        if ref >= 0: v = v + np.frombuffer(bytes(out), dt, n, ref).astype(np.int64).reshape(-1, k)
        out[o:o + n * bits // 8] = (v % mod).astype(dt).reshape(-1).tobytes()
    return bytes(out)
