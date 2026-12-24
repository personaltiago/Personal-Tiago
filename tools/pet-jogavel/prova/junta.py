import sys
from PIL import Image
saida,alt,*fs=sys.argv[1:];alt=int(alt);I=[Image.open(f).convert('RGB') for f in fs];I=[i.resize((round(i.width*alt/i.height),alt),Image.LANCZOS) for i in I];o=Image.new('RGB',(sum(i.width for i in I)+8*(len(I)-1),alt),(60,60,60));x=0
for i in I: o.paste(i,(x,0));x+=i.width+8
o.save(saida)
