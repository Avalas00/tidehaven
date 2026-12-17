// Tidehaven • Shonan light/material baker. C++17, libwebp. See README for inputs.
// Asphalt microstructure is adapted from petergpt/cpp-3d-styles #503
// (126c, Night::buildAsphalt) and the beach field from #545 (137a, Shore).
// MIT Copyright (c) 2026 petergpt and contributors. See dist/bay/LICENSE-MIT.txt.
// This is an offline asset compiler, NOT a movie renderer on the player's CPU.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>
#include <filesystem>
#include <sstream>
using namespace std;
extern "C" {
size_t WebPEncodeRGBA(const uint8_t*,int,int,int,float,uint8_t**);
size_t WebPEncodeLosslessRGBA(const uint8_t*,int,int,int,uint8_t**);
void WebPFree(void*);
}
constexpr float pi=3.141592653589793f,tau=2*pi;
float sat(float v){return clamp(v,0.f,1.f);}
float sm(float f){return f*f*(3-2*f);}
float S(float a,float b,float f){return sm(sat((f-a)/(b-a)));}
float sq(float f){return f*f;}
float bell(float f){return expf(-f*f);}
float fract(float f){return f-floorf(f);}
template<typename T>T lerp(T a,T b,float f){return a+(b-a)*f;}
struct V {
 float x=0,y=0,z=0;
 V operator+(V a)const{return {x+a.x,y+a.y,z+a.z};}
 V operator-(V a)const{return {x-a.x,y-a.y,z-a.z};}
 V operator*(float f)const{return {x*f,y*f,z*f};}
 V operator*(V a)const{return {x*a.x,y*a.y,z*a.z};}
};
V col(int n){return V{float((n>>16)&255),float((n>>8)&255),float(n&255)}*(1.f/255);}
float lum(V a){return a.x*.213f+a.y*.715f+a.z*.072f;}
struct Image {
 int w,h;vector<uint8_t> a;
 Image(int x,int y):w(x),h(y),a(w*h*4,0){}
 void pixel(int x,int y,V c,float opacity=1) {
  if(x<0||x>=w||y<0||y>=h)return;
  uint8_t *p=a.data()+4*(y*w+x);
  auto b=[](float n)->uint8_t{return lroundf(255*sat(n));};
  p[0]=b(c.x);p[1]=b(c.y);p[2]=b(c.z);p[3]=b(opacity);
 }
 void write(const string &path,int quality=96)const{
  uint8_t *p=nullptr;
  size_t n=quality?WebPEncodeRGBA(a.data(),w,h,4*w,quality,&p):WebPEncodeLosslessRGBA(a.data(),w,h,w*4,&p);
  if(!n) throw runtime_error("webp encoding failed");
  ofstream file(path,ios::binary);file.write((char*)p,n);WebPFree(p);
  if(!file)throw runtime_error("cannot write "+path);
  cout<<path<<" "<<w<<"x"<<h<<" "<<n<<" bytes\n";
 }
};
uint32_t bits(uint32_t k){k^=k>>16;k*=0x7feb352du;k^=k>>15;k*=0x846ca68bu;k^=k>>16;return k;}
float h2(int x,int y,int seed=0){return (bits(x*0x276e9931u+y*0x94d049bbu+seed*236887u)>>8)*(1.f/16777216.f);}
int wrap(int i,int n){i%=n;return i<0?i+n:i;}
float n2(float x,float y,int nx=65536,int ny=65536,int seed=0){
 int i=floorf(x),j=floorf(y);float a=sm(x-i),b=sm(y-j);
 int ix=wrap(i,nx),jx=wrap(i+1,nx),iy=wrap(j,ny),jy=wrap(j+1,ny);
 return lerp(lerp(h2(ix,iy,seed),h2(jx,iy,seed),a),lerp(h2(ix,jy,seed),h2(jx,jy,seed),a),b);
}
float fb(float x,float y,int count,int nx=65536,int ny=65536,int seed=0){
 float sum=0,f=1,w=0;for(int i=0;i<count;i++){
  sum+=n2(x,y,nx,ny,seed+i)*f;w+=f;f*=.51f;x*=2;y*=2;nx*=2;ny*=2;
 }return sum/w;
}
string out;
void materials(){
 // At 128 texels per metre, an 8m tile spans both pebble grain and rain pools.
 // RGB = water depth, two distorted slope components. UVs are world anchored.
 constexpr int w=1024;Image wet(w,w),surf(w,w);
 for(int j=0;j<w;j++)for(int i=0;i<w;i++){
  float u=(i+.5f)/w,v=(j+.5f)/w;
  auto n=[&](int a,int b,int s=0){return n2(a*u,b*v,a,b,s);};
  float grit=h2(i,j),grain=n(560,464),broad=fb(u*8,v*6,5,8,6);
  float pool=S(.37f,.607f,broad+.067f*(grain-.5f)+.05f*(grit-.5f));
  float base=.32f+.55f*grain+.63f*grit,rough=(.0065f+.033f*(1-pool))*base;
  float dx=(n(59,42)-.5f)*.015f+(grain-.5f)*rough*.84f+(grit-.5f)*rough*.46f;
  float dy=(n(40,145)-.5f)*.017f+(n(144,256)-.5f)*.014f+(grit-.5f)*rough*2.2f;
  dx+=.005f*(n(135,78)-.5f);
  // Quantize first. Additional fine grit comes from the in-game asphalt scan.
  wet.pixel(i,j,{roundf(pool*63)/63,roundf(sat(.5f+dx*15)*31)/31,roundf(sat(.5f+dy*8)*31)/31});
  // #545's churning wake sampled at several scales + cell walls from warped Voronoi.
  float flow=fb(u*5,v*9,5,5,9,64),flow2=fb(u*8,v*6,5,8,6,143);
  float U=u+(flow-.5f)*.079f,V=v+(flow2-.5f)*.058f;
  float x=U*54,y=V*63,first=8,second=8;
  for(int a=int(floorf(x))-1;a<=int(floorf(x))+1;a++)for(int b=int(floorf(y))-1;b<=int(floorf(y))+1;b++){
   int m=wrap(a,54),n=wrap(b,63);float d=sq(x-a-h2(m,n,8))+sq(y-b-h2(m,n,9));
   if(d<first){second=first;first=d;}else second=min(second,d);
  }
  float cells=1-S(.018f,.14f,sqrtf(second)-sqrtf(first));
  float churn=fb(U*24,V*28,4,24,28,235);
  surf.pixel(i,j,{sat(.18f*cells+.82f*churn),sat(.78f*flow+.22f*flow2),sat(.14f*cells+.62f*flow2+.24f*churn)});
 }
 wet.write(out+"/asphalt.webp",96);
 surf.write(out+"/wash.webp",93);
}

struct HDR {
 int w=0,h=0;vector<V> map;
 HDR(const string&path){
  ifstream f(path,ios::binary);if(!f)throw runtime_error("Missing input HDR "+path);
  string line;while(getline(f,line)&&!line.empty()){}
  getline(f,line);istringstream read(line);string y,x;
  if(!(read>>y>>h>>x>>w)||x!="+X"||y!="-Y"||w!=2*h||w<512||w>8192) throw runtime_error("Expected -Y height +X width in a 2:1 HDR");
  map.resize(w*h/2);
  vector<int> row(w*4);
  auto next=[&](){int n=f.get();if(n<0)throw runtime_error("short HDR");return n;};
  for(int j=0;j<h/2;j++){
   if(next()!=2||next()!=2)throw runtime_error("not RLE");
   int a=next(),b=next();if(w!=a*256+b)throw runtime_error("wrong scanline");
   for(int k=0;k<4;k++)for(int i=k*w;i<(k+1)*w;){
    int tag=next(),n=tag>128?tag-128:tag;if(n<1||i+n>(k+1)*w)throw runtime_error("invalid RGBE segment");
    if(tag>128){int val=next();while(n--)row[i++]=val;}
    else while(n--)row[i++]=next();
   }
   for(int i=0;i<w;i++){
    int e=row[3*w+i];map[j*w+i]=V{row[i]+.5f,row[w+i]+.5f,row[2*w+i]+.5f}*(e?ldexpf(1,e-136):0.f);
   }
  }
 }
};
void sky(const string &path,const string &name,bool dusk){
 HDR hd(path);int w=hd.w,h=hd.h/2;int sun=0;
 vector<float> levels;for(int j=h/3;j<h;j++)for(int i=0;i<w;i++){
  int k=j*w+i;levels.push_back(lum(hd.map[k]));if(levels.back()>lum(hd.map[sun]))sun=k;
 }
 sort(levels.begin(),levels.end());
 const float elev=(h-.5f-sun/w)*pi/(2*h),az=dusk?-.105f:-.608f;
 int offset=(sun%w)-int(w*(.5f+az/tau));
 cout<<name<<" sun x="<<sun%w<<" elev="<<elev<<" median="<<levels[levels.size()/2]<<" q95="<<levels[.95*levels.size()]<<" max="<<lum(hd.map[sun])<<"\n";
 float k=(dusk?.155f:.47f)/levels[levels.size()/2];
 Image im(w,h);
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
  V v=hd.map[j*w+wrap(i+offset,w)]*k;
  auto display=[](float c){c=max(.0f,c);return powf(sat(c*(c*2.51f+.03f)/(c*(2.43f*c+.59f)+.14f)),.454545f);};
  float y=1-(j+.5f)/h;
  float strength=1.10f;
  if(dusk){
   float near=powf(max(0.f,cosf((i+.5f)/w*tau-pi-az)),3.f)*expf(-y*4.7f);
   v=v*V{1.24f+.6f*near,.85f-.11f*near,.79f-.42f*near};
  }
  V rgb={display(v.x),display(v.y),display(v.z)};
  float grey=lum(rgb);
  rgb=lerp(V{grey,grey,grey},rgb,strength);
  // Keep headroom at the horizon for an additive, subpixel sun in real time.
  float haze=.56f*expf(-y*29.f);
  if(grey>.925f)haze*=.17f;
  rgb=lerp(rgb,col(dusk?0xf5ad8a:0xc5dae6),haze);
  im.pixel(i,j,rgb);
 }
 im.write(out+"/"+name+".webp",95);
}

// The coastline has real perspective: three relief cards at different world
// depths. These are original local silhouettes, not geospatial measurements.
struct Painter : Image {
 uint32_t seed=107;
 using Image::Image;
 float r(){seed=bits(seed+10972851u);return (seed>>8)/16777216.f;}
 void box(int x,int y,int L,int H,V c){
  for(int j=0;j<H;j++)for(int i=0;i<L;i++)pixel(x+i,y+j,c);
 }
 void stroke(float x,float y,float u,float v,V c,int thickness=1){
  int n=1+max(abs(u-x),abs(v-y));
  for(int i=0;i<=n;i++){float k=float(i)/n;box(roundf(lerp(x,u,k)),roundf(lerp(y,v,k)),thickness,thickness,c);}
 }
 void crown(int x,int y,int rad,V tint){
  // Ragged umbrella-pine foliage with branch shadows, not a row of circles.
  for(int b=0;b<29;b++){
   float t=r()*tau,d=sqrtf(r());int X=x+rad*d*cosf(t),Y=y+rad*d*sinf(t)*.69f;
   int w=max(2,int(rad*(.12f+.33f*r())));
   float exposure=.75f+r()*.38f+.27f*(y-Y)/rad+.15f*(x-X)/rad;
   V a=tint*exposure;
   for(int u=-w;u<=w;u++)for(int v=-w;v<=w;v++){
    float p=r();if(sq(float(u)/w)+sq(float(v)/w)*1.34f>.7f+.47f*p)continue;
    pixel(X+u,Y+v,a*(.77f+.49f*p-.21f*(float(v)/w)));
   }
  }
 }
};
void island(){
 // Fuji-shaped folded volcanic ridges with a cut summit and descending snow channels.
 const int W=3072,H=448;Painter mountain(W,H);
 for(int x=0;x<W;x++){
  float u=float(x)/W,t=(u-.46f)*4.1f;
  float edge=min(S(.006f,.162f,u),S(.997f,.86f,u));
  float noise=fb(x*.015f,11,7)-.5f;
  float height=14+304*powf(sat(1.f-max(.0f,fabsf(t)-.053f)/1.33f),1.66f)+noise*18;
  height-=.023f*height*bell(t/.034f);
  height*=edge;
  for(int j=0;j<height;j++){
   float v=j/height,haze=1-S(.0f,259.f,j);
   float valley=abs(t)*.81f+(1-v)*.17f+.018f*noise;
   float k=(x-W*.46f)/(1.0f+.016f*max(0.f,322-j*1.f))+.034f*j+15*n2(x*.016f,j*.011f);
   float cut=fb(k*.099f,j*.009f,5)+.46f*fb(k*.241f,j*.026f,5);
   float shade=.45f+.41f*S(.14f,-.23f,t)+.29f*cut;
   float ice=S(159.f,188.f,j+51*(cut-.77f)+49*(fb(x*.054f,j*.041f,4)-.5f)-valley*8);
   ice*=.6f+.4f*S(.42f,.78f,cut);
   V stone=lerp(col(0x687f9e),col(0xa2b7c9),shade*.74f);
   V cap=lerp(col(0xa1acc3),col(0xfff9f5),shade*.84f);
   V body=lerp(stone,cap,ice);
   mountain.pixel(x,H-1-j,lerp(body,col(0xc6d5df),.06f+.69f*haze),.93f);
  }
  for(int p=0;p<3;p++){
   float high=((p==0?86.f:p==1?56.f:36.f)*(.18f+.60f*fb(x*.0029f,22+p*8,7)+.7f*fb(x*.0042f,p*7,6)))*edge;
   for(int j=0;j<high;j++){
    float ne=fb(x*.035f,j*.052f+p*9,4);
    V c=lerp(col(0x6e8d9e),col(0xbdcfda),.49f-p*.165f+ne*.20f);
    mountain.pixel(x,H-j-1,lerp(c,col(0xc1d5df),.29f*sq(1-j/high)),S(0,.26f,edge));
   }
  }
 }
 mountain.write(out+"/ridge.webp",94);

 // A separate near island: rocky terraces, clustered pines, observatory and quays.
 const int w=2048,h=640;Painter island(w,h);
 auto r=[&](){return island.r();};
 auto tower=[&](int c,int y){
  V shell=col(0xe5d9c1),iron=col(0x495962),glass=col(0x6a8791),shadow=col(0xa0a7a1);
  auto R=[](float v){return 11+13*sq((v-.49f)*2.4f)+4*v;};
  for(int i=0;i<214;i++){
   float v=i/214.f;int rad=R(v);
   for(int j=-7;j<=7;j++)island.pixel(c+j,y-i,lerp(shell,shadow,(j+7)/14.f));
   for(int k=0;k<8;k++){
    float a=k*tau/8+v*2.33f;
    island.box(c+rad*cosf(a),y-i,2,1,sinf(a)>.15f?shell:iron);
   }
   if(i%14==0)island.box(c-rad,y-i,rad*2,1,shadow);
  }
  for(int j=0;j<42;j++){
   int radius=j<14?23+j:36-j/8;
   island.box(c-radius,y-213-j,2*radius,1,j<12?shadow:j<16?shell:j<34?glass:iron);
   if(j>15&&j<34)for(int i=-29;i<=29;i+=6)island.pixel(c+i,y-213-j,shell);
  }
  for(int i=-34;i<=34;i+=4)island.box(c+i,y-262,1,9,shell);
  island.box(c-36,y-262,72,2,shell);
  island.box(c-13,y-271,26,12,iron);island.box(c-14,y-273,28,3,shell);
  island.box(c-2,y-299,4,28,shadow);island.box(c-1,y-310,2,22,iron);
 };
 tower(1022,357);
 for(int k=0;k<7;k++){
  int end=k>4?1728:1889;
  vector<int> heights(w);
  for(int x=46;x<end;x++){
   float u=x/2048.f;
   float land=(.83f*bell((u-.475f)/.28f)+.19f*bell((u-.728f)/.105f)+.19f*bell((u-.201f)/.055f));
   float step=S(.055f,.207f,u)*S(.936f,.788f,u);
   float ridge=fb(.0071f*x,k*2.21f,7)*.187f+.33f*n2(x*.0029f,9.3f+k);
   float high=step*(42+(285-k*34)*land*(.82f+ridge-.105f*k))+10;
   if(k>=5)high*=.51f;
   heights[x]=max(0,min(h-1,int(high)));
   for(int y=0;y<high;y++){
    float n=fb(x*.04f,y*.06f,4);
    V rock=lerp(col(0x434f53),col(0xb2a594),.12f+.59f*n+.27f*fb(x*.14f+y*.016f,y*.017f,3));
    V trees=lerp(col(0x1b3633),col(0x5f7a49),n*.91f+.14f*sin(x*.03f+y*.12f));
    V c=lerp(rock,trees,S(.22f,.54f,y/high+n*.57f-.25f));
    island.pixel(x,h-1-y,lerp(c,col(0x779499),.18f-.022f*k));
   }
  }
  // Irregular breaks in the treeline reveal roofs stepped into the hills.
  for(int j=0;j<165;j++){
   int x=130+int(r()*(end-330));if(heights[x]<28)continue;
   int y=h-heights[x]+r()*22;
   if((k>0&&k<5)&&((x>338&&x<759)||(x>1218&&x<1585))&&r()<.59f){
    int W=10+r()*31,H=8+r()*22;
    V wall=lerp(col(0xb6afa2),col(0xffebcb),r());
    V roof=lerp(col(0x3d474b),col(0x697578),r());
    island.box(x,y-H,W,H+3,wall);island.box(x+W*2/3,y-H,W/3,H+3,wall*.71f);
    for(int j=0;j<H-5;j+=8)for(int i=3;i<W-4;i+=7)island.box(x+i,y-H+3+j,4,4,roof*.92f);
    for(int j=0;j<7;j++)island.box(x-3+j,y-H-j,W+6-2*j,1,roof*(1-j*.041f));
   }else{
    int radius=5+r()*13;
    V branch=lerp(col(0x1e3c38),col(0x728548),r()*.87f);
    island.crown(x,y,radius,lerp(branch,col(0x819ca3),.24f-.036f*k));
   }
  }
 }
 // Quay, breakwater, fishing boat masts and navigation lights.
 for(int i=0;i<w;i++){
  if(i<15||i>w-15)continue;
  int level=roundf(4+3*r());if(i>860)level+=4;
  for(int j=0;j<level;j++)island.pixel(i,h-1-j,lerp(col(0x313e45),col(0x999f9d),.08f+r()*.54f));
  if(i>1150&&i<1980)island.box(i,h-level-1,1,2,col(0xc6bba7));
 }
 for(int i=0;i<98;i++){
  int x=1350+int(r()*588),y=h-11-r()*5,H=11+int(r()*39);
  V c=lerp(col(0xd4d7d4),col(0x7b8b91),r());
  island.box(x,y-H,1,H,c);island.box(x-7,y-4,16,4,c);
  if(i%3==1)island.stroke(x,y-H,x+6,y-5,c*.86f);
 }
 for(int k=0;k<2;k++){
  int x=k?1965:60;island.box(x,h-39,7,29,col(k?0xb4533b:0xededde));
  island.box(x-1,h-40,9,3,col(0x505d61));island.box(x+1,h-45,5,5,col(0xe9e3cc));
 }
 island.write(out+"/island.webp",94);
}

int main(int argc,char **argv){
 try{
  if(argc<3)throw runtime_error("usage: bake-shonan OUTPUT {materials|island|sky source.hdr stem day/dusk}");
  out=argv[1];filesystem::create_directories(out);string mode=argv[2];
  if(mode=="materials") materials();
  else if(mode=="sky"&&argc==6) sky(argv[3],argv[4],string(argv[5])=="dusk");
  else if(mode=="island") island();
  else throw runtime_error("Unsupported mode");
 }catch(const exception&e){cerr<<e.what()<<"\n";return 2;}
}
