using System;
using System.IO;
using System.Windows.Forms;

class YuriFixture {
    [STAThread] static void Main(string[] args) {
        var form=new Form{Text="Yuri Test Pad "+args[0],Width=400,Height=230,StartPosition=FormStartPosition.CenterScreen};
        var field=new TextBox{AccessibleName="Message",Left=30,Top=30,Width=310};
        var submit=new Button{Text="Apply",Left=30,Top=90,Width=120};
        var secret=new TextBox{AccessibleName="Protected",UseSystemPasswordChar=true,Visible=false,Top=130};
        submit.Click+=(s,e)=>{File.WriteAllText(args[1],field.Text);secret.Visible=true;};
        form.Controls.AddRange(new Control[]{field,submit,secret});
        var timer=new Timer{Interval=60000};
        timer.Tick+=(s,e)=>form.Close();
        timer.Start();
        form.Shown+=(s,e)=>form.Activate();
        Application.Run(form);
    }
}
