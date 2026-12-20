// Disposable practice windows. Never persist field contents.
using System;
using System.Windows.Forms;
class Practice {
 [STAThread] static void Main(){
  Application.EnableVisualStyles();
  var bounds=Screen.PrimaryScreen.WorkingArea;
  var forms=new Form[2];
  int remaining=2;
  for(int i=0;i<2;i++){
   var form=new Form{Text="Yuri Practice "+(i==0?"A":"B"),Width=370,Height=235,StartPosition=FormStartPosition.Manual,Left=bounds.Left+Math.Max(0,(bounds.Width-750)/2)+i*378,Top=bounds.Top+80};
   forms[i]=form;
   form.Controls.Add(new Label{Text=i==0?"1   Share Practice A first.":"2   Select Practice B second.",Left=20,Top=20,Width=310});
   var input=new TextBox{AccessibleName="Message",Text=i==0?"Sunrise hike":"",Left=20,Top=55,Width=310};
   form.Controls.Add(input);
   form.Controls.Add(new Label{Text="In Yuri, choose Hands-free tasks across apps. Then ask “Copy Message from app one to Message in app two”.",Left=20,Top=95,Width=310,Height=76});
   form.FormClosed+=(s,e)=>{if(--remaining==0)Application.ExitThread();};
   form.Show();
  }
  var timer=new Timer{Interval=600000};timer.Tick+=(s,e)=>Application.ExitThread();timer.Start();
  Application.Run();
 }
}
