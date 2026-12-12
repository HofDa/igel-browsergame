"""South Tyrolean valley flora. Run uv run --with pillow --with numpy python tools/art/make_valley.py"""
import math
import random
from make_flowers import Canvas, finish, leaf, petals, hexc

sage = ('#314936', '#608055', '#abc076')
bronze = ('#713619', '#ac5f24', '#e4a449')
wood = ('#462923', '#79513a', '#b07d4c')


def verge(kind):
    c = Canvas(48, 47)
    rng = random.Random(44)
    for x, y in [(10, 15), (22, 6), (37, 12), (29, 21), (15, 26)]:
        base = 24 + (x-24)*.36
        c.line([(base, 46), (x, y)], 1.4, '#607438')
        for j in range(5):
            f = .15 + .13*j
            u, v = base + (x-base)*f, 46+(y-46)*f
            side = (-1)**j
            if kind == 'yarrow':
                for k in range(5):
                    leaf(c, u+side*k*1.6, v-k, 4, 1.45, side*.6 - 1.5, sage)
                c.line([(u,v), (u+side*8,v-5)], 1, '#859a50')
            else:
                leaf(c, u, v, rng.uniform(7,12), 1.6 if kind == 'ragwort' else 3.2, -1.57+side*1.1, sage)
        if kind == 'yarrow':
            for dx in [-6,-3,0,3,6]:
                dy = abs(dx)*.42
                c.line([(x,y+7),(x+dx,y+dy)], 1, '#9c963e')
                for i in range(5):
                    c.disc(x+dx+rng.uniform(-2,2), y+dy+rng.uniform(-1,1), 1.18, rng.choice(['#f8ebca','#fff9ec','#cdaa87']))
        elif kind == 'ragwort':
            petals(c,x,y,12,1,5,1.9,('#bd670e','#f4be21','#ffe473'),rot=x)
            c.blob(x,y,2.4,2,0,('#9e4b10','#d98c0b','#ffca2d'))
        else:
            c.blob(x,y+3,4,4,0,wood)
            for i in range(-6,7):
                leaf(c,x+i*.39,y+2, rng.uniform(4,7),2,-1.57+i*.14,('#752650','#b44583','#ee91bb'))
    finish(c,kind)


def cattails():
    c = Canvas(54, 66)
    for x,y in [(15,16),(28,5),(40,12)]:
        c.line([(27,65),(x,y-4)],1.5,'#ada45b')
        c.blob(x,y+8,2.9,9,(27-x)*-.016,('#49251c','#763f24','#b57539'))
    for i in range(15):
        dx = (i-7)*3.65
        x = 26+dx*.33
        y = 17 + (i*13)%28
        c.poly([(x-2,65),(x+dx*.32,y+12),(26+dx,y),(x+dx*.32+3,y+12),(x+2,65)],hexc(['#485a28','#698338','#879748'][i%3]))
        c.line([(x-1,64),(x+dx*.32,y+12),(26+dx,y)],.85,'#bac16a')
    finish(c,'cattails')


def pergl():
    c = Canvas(126,79)
    rng = random.Random(108)
    for x in (14,111):
        for w, col in zip((6,4,1.5),wood):
            c.line([(x,77),(x,16),(x+10,6)],w,col)
        c.line([(x-2,73),(x+1,60),(x-2,49)],1,wood[0])
    c.line([(3,20),(123,20)],5,wood[0])
    c.line([(3,19),(123,19)],2,wood[2])
    for x, side in [(24,1),(102,-1)]:
        path=[(x,76),(x+side*3,61),(x,39),(x+side*6,25),(x+side*37,19)]
        c.line(path,5,'#472623')
        c.line(path,2,'#986342')
    for x in (12,38,53,78,94,113):
        y = rng.randrange(22,31)
        c.line([(x-4,17),(x,y+5)],1.6,'#a78133')
        for j in range(5):
            for k in range(5-j):
                u=x+(k-(4-j)/2)*3.2+rng.random()
                c.blob(u,y+j*3,2.2,2.45,0,('#351e3a','#713855','#b6738d'))
                c.disc(u-.7,y+j*3-.8,.55,'#ffbcb0')
    for i in range(48):
        x=10+i*7%106
        y=rng.uniform(8,19)+4*math.sin(x/12)
        palette=rng.choice([('#384323','#717a2c','#a5aa3d'),bronze,('#61601e','#b6a132','#e8c657')])
        for a in range(-2,3):
            leaf(c,x,y,10-abs(a)*1.5,5,1.6+a*.79,palette)
        c.line([(x,y),(x,y+7)],.85,'#eed078')
    finish(c,'vernatsch')


def chestnut():
    c = Canvas(55,30)
    rng = random.Random(58)
    for x,y,a in [(6,23,-.52),(25,23,-.96),(30,24,-.31)]:
        leaf(c,x,y,25,8,a,bronze)
        for i in range(2,23,2):
            for sign in (-1,1):
                leaf(c,x+i*math.cos(a),y+i*math.sin(a),5,1.8,a+sign*.85,bronze)
        c.line([(x,y),(x+25*math.cos(a),y+25*math.sin(a))],1,'#75441b')
    for x,y in [(14,16),(28,19)]:
        c.disc(x,y,7,'#78501b')
        for i in range(94):
            a = i*2.4
            r = rng.uniform(1,8)
            c.line([(x+r*math.cos(a),y+r*math.sin(a)),(x+(r+3)*math.cos(a),y+(r+3)*math.sin(a))],1.2,rng.choice(['#72431b','#a29b29','#dfb24c','#ddcf70']))
        c.blob(x,y,5,4.7,0,('#623716','#c28839','#efce84'))
    for x,y in [(25,17),(39,23)]:
        c.blob(x,y,5.1,5.3,-.4,('#461817','#8a3620','#cc6b3f'))
        c.line([(x-3,y+3),(x,y+4),(x+3,y+3)],1.9,'#ddb071')
        c.line([(x-2,y-3),(x-3,y-6)],1.4,'#81421f')
    finish(c,'keschtn')


if __name__ == '__main__':
    for name in ('yarrow','ragwort','knapweed'):
        verge(name)
    cattails()
    pergl()
    chestnut()
