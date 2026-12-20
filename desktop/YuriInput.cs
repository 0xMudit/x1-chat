// A bounded PCM input stream for one explicitly chosen Windows capture endpoint.
// Each recognizer runs in its own short-lived process. Never switch devices on failure.
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
public sealed class YuriInput : Stream {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
 struct Caps {public ushort mid,pid; public uint v; [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string name;public uint formats;public ushort chans,res;}
 [StructLayout(LayoutKind.Sequential,Pack=2)]
 struct Format {public ushort tag,channels;public uint rate,bytes;public ushort align,bits,extra;}
 [StructLayout(LayoutKind.Sequential)]
 struct Header {public IntPtr data;public uint length,count;public IntPtr user;public uint flags,loops;public IntPtr next,reserved;}
 [DllImport("winmm.dll")] static extern int waveInGetNumDevs();
 [DllImport("winmm.dll")] static extern int waveInGetDevCapsW(IntPtr id,out Caps c,int size);
 [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr h,int dev,ref Format f,IntPtr cb,IntPtr arg,uint flags);
 [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr h,IntPtr p,int n);
 [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr h,IntPtr p,int n);
 [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr h,IntPtr p,int n);
 [DllImport("winmm.dll")] static extern int waveInStart(IntPtr h);
 [DllImport("winmm.dll")] static extern int waveInReset(IntPtr h);
 [DllImport("winmm.dll")] static extern int waveInClose(IntPtr h);
 public static string[] Devices(){
   var list=new List<string>();
   for(int i=0;i<waveInGetNumDevs();i++){Caps c;if(waveInGetDevCapsW((IntPtr)i,out c,Marshal.SizeOf(typeof(Caps)))==0) list.Add(i+" · "+c.name);}
   return list.ToArray();
 }
 static void Check(int code){if(code!=0)throw new IOException("Microphone unavailable.");}
 IntPtr h;
 int pos,index;
 List<IntPtr> buffers=new List<IntPtr>();
 int size=Marshal.SizeOf(typeof(Header));
 public YuriInput(string device){
  int id=-1;
  if(!String.IsNullOrEmpty(device)){
   if(Array.IndexOf(Devices(),device)<0)throw new IOException("Select the microphone again.");
   id=int.Parse(device.Split(' ')[0]);
  }
  Format f=new Format{tag=1,channels=1,rate=16000,bytes=32000,align=2,bits=16};
  Check(waveInOpen(out h,id,ref f,IntPtr.Zero,IntPtr.Zero,0));
  try{
   for(int i=0;i<16;i++){
    IntPtr p=Marshal.AllocHGlobal(size+3200);
    Header b=new Header{length=3200,data=IntPtr.Add(p,size)};
    Marshal.StructureToPtr(b,p,false);buffers.Add(p);
    Check(waveInPrepareHeader(h,p,size));Check(waveInAddBuffer(h,p,size));
   }
   Check(waveInStart(h));
  }catch{Dispose();throw;}
 }
 public override int Read(byte[] dest,int offset,int count){
  if(count<=0||h==IntPtr.Zero)return 0;
  var p=buffers[index];var since=DateTime.UtcNow;
  while((Marshal.ReadInt32(p,IntPtr.Size*2+8)&1)==0){
   if((DateTime.UtcNow-since).TotalSeconds>4)throw new IOException("No microphone signal.");
   Thread.Sleep(8);
  }
  int length=Marshal.ReadInt32(p,IntPtr.Size+4);
  int take=Math.Min(count,length-pos);
  Marshal.Copy(IntPtr.Add(p,size+pos),dest,offset,take);
  pos+=take;
  if(pos>=length){pos=0;index=(index+1)%buffers.Count;Check(waveInAddBuffer(h,p,size));}
  return take;
 }
 public MemoryStream Capture(bool test){
  var audio=new MemoryStream();var b=new byte[3200];
  var release=System.Threading.Tasks.Task.Factory.StartNew(()=>Console.ReadLine());
  int n=0;
  while(n++<(test?25:150)&&!release.IsCompleted){int count=Read(b,0,b.Length);audio.Write(b,0,count);}
  audio.Position=0;return audio;
 }
 public MemoryStream Utterance(){
  var audio=new MemoryStream();var b=new byte[3200];
  int quiet=0,spoken=0;
  for(int i=0;i<150;i++){
   int count=Read(b,0,b.Length);
   int peak=0;
   for(int k=0;k+1<count;k+=2)peak=Math.Max(peak,Math.Abs((int)BitConverter.ToInt16(b,k)));
   if(peak>550){spoken++;quiet=0;}else quiet++;
   audio.Write(b,0,count);
   if(spoken>=2&&quiet>=11)break;
   if(spoken<2&&i>=85)return new MemoryStream();
  }
  audio.Position=0;return audio;
 }
 public static int Peak(MemoryStream s){
  var buf=s.ToArray();int peak=0;for(int i=0;i+1<buf.Length;i+=2)peak=Math.Max(peak,Math.Abs((int)BitConverter.ToInt16(buf,i)));
  return peak;
 }
 protected override void Dispose(bool v){
  if(h!=IntPtr.Zero){waveInReset(h);foreach(var p in buffers){if(waveInUnprepareHeader(h,p,size)==0)Marshal.FreeHGlobal(p);}waveInClose(h);h=IntPtr.Zero;}
  base.Dispose(v);
 }
 public override bool CanRead{get{return true;}}public override bool CanSeek{get{return false;}}public override bool CanWrite{get{return false;}}
 public override long Length{get{throw new NotSupportedException();}}
 public override long Position{get{return 0;}set{throw new NotSupportedException();}}
 public override void Flush(){}public override void SetLength(long value){throw new NotSupportedException();}
 public override long Seek(long a,SeekOrigin b){throw new NotSupportedException();}public override void Write(byte[] a,int b,int c){throw new NotSupportedException();}
}
