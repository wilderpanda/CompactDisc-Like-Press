"""Read a downloaded DiscPress ZIP independently. Requires Pillow."""
from io import BytesIO
from pathlib import Path
from struct import unpack_from
import json, sys, zipfile
import xml.etree.ElementTree as ET
from PIL import Image, ImageChops

def verify(path):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        job = json.loads(z.read('08_JOB.json'))
        assert len(z.namelist()) == (14 if job.get('back') else 8)
        cfg, sheet = job['factory'], job['print']
        dpi = cfg['dpi']
        w,h = (round(sheet[k]*dpi/25.4) for k in ('width','height'))
        a,b = sheet['parts']
        assert a['w'] == cfg['h']+10 and b['w'] == cfg['disc']
        assert b['x']-a['x']-a['w'] == 2*cfg['bleed']+4
        cut = ET.fromstring(z.read('03_CUT.svg'))
        assert cut.attrib['width'] == str(sheet['width'])+'mm'
        assert cut.attrib['height'] == str(sheet['height'])+'mm'
        assert len(list(cut.iter())) == 7
        assert float(cut[0][1].attrib['rx'])==2.5
        for part, group in zip(sheet['parts'],cut):
            hole = group[0].attrib
            for k,origin in [('cx','x'),('cy','y')]:
                assert float(hole[k]) == part[k]+part[origin]
            assert float(hole['r']) == part['r']
        assert float(cut[1][1].attrib['r'])*2 == cfg['disc']
        rgb,white=[Image.open(BytesIO(z.read(f))) for f in ('01_COLOR.png','02_WHITE.png')]
        for im in (rgb,white):
            assert im.size == (w,h) and im.mode=='RGBA'
            assert all(abs(d-dpi)<0.05 for d in im.info['dpi'])
            assert im.getpixel((round(w*(a['x']+a['w']+cfg['bleed']+2)/sheet['width']),h//2))[3]==0
        assert white.getpixel((w//4,h//2))==(255,255,255,255)
        if cfg['choke']>0:
            assert ImageChops.subtract(white.getchannel('A'),rgb.getchannel('A')).getextrema()[1]<=1
        psd=z.read('04_LAYERS.psd')
        assert psd[:4]==b'8BPS'
        assert unpack_from('>HIIHH',psd,12)==(4,h,w,8,3)
        assert unpack_from('>I',psd,46)[0]==dpi*65536
        assert unpack_from('>I',psd,54)[0]==dpi*65536
        doc=Image.open(BytesIO(psd))
        assert doc.size==(w,h) and doc.n_frames==4
        assert doc.getpixel((w//4,h//2)) == rgb.getpixel((w//4,h//2))
        assert [l[0] for l in doc.layers] == ['A_WHITE','B_WHITE','A_COLOR','B_COLOR']
        doc.seek(2)  # Pillow may start at frame 1 with the document composite.
        for i,(_,_,bounds,_) in enumerate(doc.layers):
            doc.seek(i+1)
            compare=(white if i<2 else rgb).crop(bounds)
            # Compare every layer's alpha plane and visible RGB to its source PNG.
            actual=doc.crop(bounds)
            assert actual.mode=='RGBA'
            assert ImageChops.difference(compare.getchannel('A'),actual.getchannel('A')).getbbox() is None
            assert ImageChops.difference(compare.convert('RGB'),actual.convert('RGB')).getbbox() is None
        for name in ('05_PROOF.png','06_MOCKUP.png'):
            Image.open(BytesIO(z.read(name))).verify()
        assert '打样' in z.read('07_ORDER.txt').decode('utf-8-sig')
        if job.get('back'):
            back=job['back']
            assert len(back['parts']) == 1
            plate=back['parts'][0]
            assert plate['x']+a['x']+a['w']==sheet['width']
            assert plate['cx']+a['cx']==a['w'] and plate['cy']==a['cy']
            back_color,back_white=[Image.open(BytesIO(z.read(f))) for f in ('09_BACK_COLOR.png','10_BACK_WHITE.png')]
            layers=Image.open(BytesIO(z.read('11_BACK.psd')))
            assert layers.size==(w,h) and [l[0] for l in layers.layers]==['A_WHITE','A_COLOR']
            layers.seek(2)
            for i,im in enumerate((back_white,back_color)):
                assert im.size==(w,h) and abs(im.info['dpi'][0]-dpi)<0.05
                assert im.getpixel((w//4,h//2))[3]==0
                assert im.getpixel((w*3//4,h//2))[3]==255
                layers.seek(i+1)
                rect=layers.layers[i][2]
                assert not ImageChops.difference(im.crop(rect),layers.crop(rect)).getbbox(alpha_only=False)
            front_alpha=rgb.getchannel('A')
            front_alpha.paste(0,(round(w*(b['x']-cfg['bleed']-2)/sheet['width']),0,w,h))
            flipped=front_alpha.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            # Vector antialiasing may differ by a pixel when rasterising mirrored arcs.
            assert sum(i*n for i,n in enumerate(ImageChops.difference(flipped,back_color.getchannel('A')).histogram()))<255*(w+h)
            for f in ('13_FRONT_FLAT.png','14_BACK_FLAT.png'):
                flat=Image.open(BytesIO(z.read(f)))
                assert flat.size == tuple(round(a[k]*dpi/25.4) for k in ['w','h'])
                hole_x=5 if 'FRONT' in f else a['w']-5
                assert flat.getpixel((round(hole_x*dpi/25.4),round(5*dpi/25.4)))[3]==0
            Image.open(BytesIO(z.read('12_BACK_PROOF.png'))).verify()
        print(Path(path).name, w,h,dpi,'PPI, PSD, SVG, PNG and ZIP passed')

if __name__=='__main__':
    for file in sys.argv[1:]:
        verify(file)
