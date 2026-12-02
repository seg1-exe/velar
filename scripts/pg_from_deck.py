"""Refait les médias du playground à partir de ceux du deck « VELAR — Agency V2 »
(mêmes images et vidéos que la présentation, même définition, mais beaucoup moins compressées).
- petites versions (le mur) : images 900 px max (webp q84), vidéos 360 px sur le petit côté
  (H.264 crf 26), sans son, 10 s max, affiche webp ;
- grand format (plein écran) : définition de la source (rien n'est agrandi), images webp q88,
  vidéos H.264 crf 20, sans son, 10 s max.
Usage : python pg_from_deck.py <dossier des fichiers du deck> <public/medias/playground>"""
import os, subprocess, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
IMAGES = {
    's10-2cd4c8b4': '065a33b47e94e201d569cf88c217d5de.webp',
    's11-35d697cf': 'c1958b92ee62c11a60fa7d881c5aebfc.jpg',
    's11-7068b9d9': '763e359600acf79587171944b00204ed.jpg',
    's11-a72bd9d1': '33de7960e542e44a0936557abf83c43c.jpg',
    's12-cf6bc709': '4a0db060673048135494909149336905.jpg',
    's13-00ee8156': '5b99db454c09b468ccd2710c159a4865.jpg',
    's13-6b498b8c': '2a5e18b91461df86a232245119ef43d7.jpg',
    's13-a04785ca': '7eeae4a37b685bd343a84e8112cc5e56.jpg',
    's13-b6861427': 'd50ae1ef9e73c435dfe134ed6ed390ee.jpg',
    's14-81bb586a': 'db971a01fd199da2baf27bc803d2bee4.jpg',
    's23-eca65364': '156f867eb1f8e189ebc1935167723d4e.jpg',
    's25-01410faf': 'a36bd1c8a50e36b9844daedf8ac9a2f5.jpg',
    's25-ddc040ff': '2443602bf46d6881faf47c4f4e074a87.jpg',
    's27-554923f6': 'b415158c49cacd9c615f17e1c89ca76e.jpg',
    's28-232b2ac2': '28f25bfde2710d122a0ac8976c74718e.jpg',
    's28-3f1132f7': 'bd787c115da7e95a112dc6aa91b889fe.jpg',
    's28-74addb13': 'f48e89a3a935c3495bd6a8c761fba3a3.jpg',
    's36-36d1e48d': '7b1ce47b890d2bae49e80520d1770e7d.jpg',
}
# nom → (fichier source, découpe ffmpeg ou None)
VIDEOS = {
    's05-7974284f': ('c8471b67514541d59bae4908f60ee8c9.mp4', None),
    's07-b5c3f9ca-l': ('56de958901c122285b9458236ff69a18.mp4', 'crop=906:512:0:0'),
    's07-b5c3f9ca-r': ('56de958901c122285b9458236ff69a18.mp4', 'crop=906:512:942:0'),
    's22-11d3d0dd': ('5652d6c8c8efdf68ec3dacebcd70560f.mp4', None),
    's22-4050a4c2': ('7a164e432334fd00e8e4c8f2c982191e.mp4', None),
    's22-2e3c8e5c': ('ff43935281d1a13312504e796ead7275.mp4', None),
    's22-0dcc8f95': ('87ec602027cb4c4b4da6d225d894effe.mp4', None),
    's26-7942f967': ('808772fcfd7e61d6acdb1dadf307e905.mp4', None),
    's26-b61c96b5': ('1b48a9f64e0e2fdd7982a454eae37760.mp4', None),
    's26-b58b5e75': ('a2fee882049bdee741d2d2de774c807c.mp4', None),
    's33-aa3893ee': ('e35b3834340c1624a7ffd541743f9240.mp4', None),
}
POSTER_AT = {'s33-aa3893ee': 2.0, 's05-7974284f': 3.0}  # premières images noires / floues


def run(args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args, check=True)


def dur(f):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


total = {'small': 0, 'hd': 0}
for name, (f, crop) in VIDEOS.items():
    inp = os.path.join(src, f)
    pre = (crop + ',') if crop else ''
    small = os.path.join(dst, name + '.mp4')
    run(['-i', inp, '-t', '10', '-an', '-vf', pre + "scale='if(gt(iw,ih),-2,min(360,iw))':'if(gt(iw,ih),min(360,ih),-2)'",
         '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', small])
    hd = os.path.join(dst, name + '-hd.mp4')
    run(['-i', inp, '-t', '10', '-an', '-vf', pre + 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', hd])
    tmp = os.path.join(dst, '_p.png')
    run(['-ss', str(min(POSTER_AT.get(name, 0.3), dur(small) - 0.2)), '-i', small, '-frames:v', '1', tmp])
    Image.open(tmp).convert('RGB').save(os.path.join(dst, name + '.webp'), 'WEBP', quality=84, method=6)
    os.unlink(tmp)
    total['small'] += os.path.getsize(small)
    total['hd'] += os.path.getsize(hd)

for name, f in IMAGES.items():
    im = Image.open(os.path.join(src, f)).convert('RGB')
    hd = os.path.join(dst, name + '-hd.webp')
    im.save(hd, 'WEBP', quality=88, method=6)
    sm = im.copy()
    sm.thumbnail((900, 900), Image.LANCZOS)
    p = os.path.join(dst, name + '.webp')
    sm.save(p, 'WEBP', quality=84, method=6)
    total['small'] += os.path.getsize(p)
    total['hd'] += os.path.getsize(hd)

print({k: round(v / 1e6, 1) for k, v in total.items()}, 'Mo')
