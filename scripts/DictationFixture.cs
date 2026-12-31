using System;
using System.IO;
using System.Windows.Forms;
class DictationFixture {
    [STAThread] static void Main(string[] args) {
        var form=new Form{Text="Yuri Dictation Test "+args[0],Width=410,Height=130,StartPosition=FormStartPosition.CenterScreen};
        var field=new TextBox{AccessibleName="Notes",Left=25,Top=25,Width=340,Text="note ",UseSystemPasswordChar=args[0]=="protected"};
        field.TextChanged+=(s,e)=>File.WriteAllText(args[1],field.Text);
        var other=new TextBox{AccessibleName="Other",Top=52,Width=125};
        var secret=new TextBox{AccessibleName="Hidden",Top=52,Left=150,UseSystemPasswordChar=true};
        other.TextChanged+=(s,e)=>File.WriteAllText(args[1]+".wrong",other.Text);
        form.Controls.AddRange(new Control[]{field,other,secret});
        var watch=new Timer{Interval=100};
        watch.Tick+=(s,e)=>{
            if(File.Exists(args[1]+".protect"))secret.Focus();
            else if(File.Exists(args[1]+".move"))other.Focus();
        };
        watch.Start();
        var timer=new Timer{Interval=25000};
        timer.Tick+=(s,e)=>form.Close();
        timer.Start();
        form.Shown+=(s,e)=>{form.Activate();field.Focus();field.Select(field.Text.Length,0);};
        Application.Run(form);
    }
}
