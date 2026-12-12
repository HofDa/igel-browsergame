"""Old grafted chestnuts. Run uv run --with pillow --with numpy python tools/art/make_chestnuts.py"""
import random
from math import cos, sin, tau
from make_flowers import Canvas, finish, leaf

def tree(seed, name):
    c = Canvas(160, 148)
    r = random.Random(seed)
    bark = ['#362324','#5c3928','#92603b','#cb9257']
    def limb(points, width):
        for i,col in enumerate(bark):
            c.line([(x-i*width*.09,y-i*width*.06) for x,y in points],width*(1-.27*i),col)
    for dx in [-26,21,-14,8]:
        limb([(80,124),(80+dx*.5,137),(80+dx,141+r.randint(-2,3))],6)
    limb([(80,140),(82,116),(76,95),(82,59)],20)
    for j in range(10):
        x=r.randrange(73,89)
        c.line([(x,138),(x+2,117),(x-4,99)],r.uniform(.6,2),r.choice(bark[:3]))
    c.blob(78,109,4,8,-.25,('#ad7242','#422522','#211820'))
    clusters = []
    for side in (-1,1):
        for j in range(5):
            x = 80+side*(56-11*j)
            y = 33+r.randrange(-9,9)+7*(4-j)
            path=[(79,98-j*5),(80+side*r.randint(10,24),r.randint(70,87)-4*j),(x-side*11,y+12),(x,y)]
            limb(path,8)
            limb([path[1],(x,y+20),(x+side*6,y+14)],4)
            clusters.extend([(x,y),(x-side*11,y+14),(x,y+17)])
    colors=[('#393d20','#595a24','#858633'),('#594222','#957023','#c29738'),
            ('#55331c','#995126','#d48035'),('#3e471c','#73772a','#b5ad42')]
    for x,y in sorted(clusters+[(67,24),(84,21),(101,28)],key=lambda p:-p[1]):
        palette=r.choice(colors)
        c.blob(x,y,18,13,0,('#302c1c',palette[0],palette[1]))
        for _ in range(58):
            a=r.random()*tau
            f=r.random()**.5
            u,v=x+13*f*cos(a),y+9*f*sin(a)
            leaf(c,u,v,r.uniform(6,10),r.uniform(2.4,4.2),a+.4, palette if v<y+4 else colors[0])
        if r.random()<.57:
            for i in range(10):
                leaf(c,x,y+7,4,1.3,i*tau/10,colors[3])
            c.blob(x,y+7,2.4,2.5,0,('#775023','#a9993b','#f2ca64'))
    finish(c,name)

if __name__ == '__main__':
    tree(4,'chestnut-gold')
    tree(29,'chestnut-amber')
