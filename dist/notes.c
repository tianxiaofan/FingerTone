// Render the unaccompanied notes used by the tablature. TimGM6mb, GPL-2.0-only.
// gcc notes.c -o notes -l:libfluidsynth.so.3 -lm && ./notes
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
typedef void *Handle;
extern Handle new_fluid_settings(void),new_fluid_synth(Handle);
extern int fluid_settings_setnum(Handle,const char*,double),fluid_settings_setint(Handle,const char*,int);
extern int fluid_synth_sfload(Handle,const char*,int),fluid_synth_program_select(Handle,int,int,int,int);
extern int fluid_synth_noteon(Handle,int,int,int),fluid_synth_write_float(Handle,int,void*,int,int,void*,int,int);
extern void delete_fluid_synth(Handle);
extern void delete_fluid_settings(Handle);
#define RATE 32000
#define N (RATE*4)
static float l[N],r[N];
int main(void){
 Handle settings=new_fluid_settings();
 fluid_settings_setnum(settings,"synth.sample-rate",RATE);
 fluid_settings_setint(settings,"synth.chorus.active",0);
 fluid_settings_setint(settings,"synth.reverb.active",0);
 int pitches[]={42,43,48,50,52,55,59,62,64,69};
 for(int prog=24;prog<=25;prog++){
  char path[40];sprintf(path,"%s.pcm",prog==25?"steel":"nylon");
  FILE *out=fopen(path,"wb");if(!out)return 1;
  for(int j=0;j<10;j++){
   Handle synth=new_fluid_synth(settings);
   int id=fluid_synth_sfload(synth,"/usr/share/sounds/sf2/TimGM6mb.sf2",1);
   if(id<0||fluid_synth_program_select(synth,0,id,0,prog)||fluid_synth_noteon(synth,0,pitches[j],86)) return 2;
   fluid_synth_write_float(synth,N,l,0,1,r,0,1);
   double peak=0,rms=0;int start=0;
   for(int i=0;i<N;i++){l[i]=(l[i]+r[i])/2;peak=fmax(peak,fabs(l[i]));if(i<RATE/4)rms+=l[i]*l[i];}
   if(peak<0.0001)return 3;
   while(fabs(l[start])<peak*0.002)start++;
   start=start>12?start-12:0;
   printf("%d %d start %d rms %.3f\n",prog,pitches[j],start,sqrt(rms/(RATE/4))/peak);
   for(int i=0;i<N;i++){
    int16_t v=(i+start<N)?lrint(32000*l[i+start]/peak):0;
    fwrite(&v,2,1,out);
   }
   delete_fluid_synth(synth);
  }
  fclose(out);
 }
 delete_fluid_settings(settings);
}
