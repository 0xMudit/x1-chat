// Build on the Windows runner. All requests and replies are JSON on private pipes.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

static class YuriWindow {
    delegate bool Callback(IntPtr h, IntPtr unused);
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int L,T,R,B; }
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr window,Callback fn, IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback fn, IntPtr arg);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rect r);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s,int n);
    [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
    [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr mode);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x,int y);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern uint SendInput(uint n, Input[] values, int size);
    // This helper is compiled only for x64. KEYBDINPUT starts at offset 8.
    [StructLayout(LayoutKind.Explicit, Size=40)] struct Input {
        [FieldOffset(0)] public int type;
        [FieldOffset(8)] public ushort vk;
        [FieldOffset(10)] public ushort scan;
        [FieldOffset(12)] public int flags;
        [FieldOffset(20)] public int mouseFlags;
    }
    public class Request {
        public string op, title, key, text, inbox;
        public long handle;
        public int pid;
        public bool activate, task;
    }
    public class Control {
        public string key, name, kind;
        public bool editable, readable;
        [ScriptIgnore] public AutomationElement node;
    }
    static string Title(IntPtr h) {
        var s=new StringBuilder(512);
        GetWindowText(h,s,s.Capacity);
        return s.ToString();
    }
    static string BrowserName(int pid) {
        try {
            using(var proc=Process.GetProcessById(pid)){
                switch(proc.ProcessName.ToLowerInvariant()) {
                    case "firefox": return "Firefox";
                    case "chrome": return "Chrome";
                    case "brave": return "Brave";
                }
            }
        } catch {}
        return "";
    }
    static bool Allowed(IntPtr h,out int pid) {
        GetWindowThreadProcessId(h,out pid);
        if (pid<=0 || !IsWindowVisible(h) || IsIconic(h)) return false;
        var title=Title(h);
        if (title.Length>=511 || Regex.IsMatch(title,@"[\u0000-\u001f\u202a-\u202e\u2066-\u2069]") || String.IsNullOrWhiteSpace(title) || Regex.IsMatch(title,@"(?i)password|passcode|one.time code|authenticator|credential|windows security|private browsing|incognito|inprivate|^X1 Chat|^Program Manager$")) return false;
        try {
            using (var p=Process.GetProcessById(pid))
                return !Regex.IsMatch(p.ProcessName,@"(?i)^(msedge|msedgewebview2|opera|opera_gx|vivaldi|arc|librewolf|waterfox|chromium|iexplore|tor|zen|browser|floorp|sidekick|cmd|powershell.*|pwsh|conhost|windowsterminal|mintty|wt|wezterm.*|bash|wsl|regedit|taskmgr|mmc|consent|credentialui.*|1password|protonpass|proton pass|protonvpn.*|bitwarden|keepass.*|code|cursor|devenv|electron|x1 chat)$");
        } catch { return false; }
    }
    // Only auto-attach newly created windows from the inbox Windows apps.
    static string Inbox(int pid) {
        try {
            using(var p=Process.GetProcessById(pid)) {
                var path=Path.GetFullPath(p.MainModule.FileName);
                if(String.Equals(path,Path.Combine(Environment.SystemDirectory,"notepad.exe"),StringComparison.OrdinalIgnoreCase)) return "Notepad";
                var packages=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"WindowsApps")+"\\";
                if(!path.StartsWith(packages,StringComparison.OrdinalIgnoreCase)) return "";
                var suffix=path.Substring(packages.Length);
                if(Regex.IsMatch(suffix,@"(?i)^Microsoft\.WindowsNotepad_[^\\]+__8wekyb3d8bbwe\\(Notepad\\)?Notepad\.exe$")) return "Notepad";
                if(Regex.IsMatch(suffix,@"(?i)^Microsoft\.WindowsCalculator_[^\\]+__8wekyb3d8bbwe\\Calculator(App)?\.exe$")) return "Calculator";
            }
        } catch {}
        return "";
    }
    static string InboxWindow(IntPtr h,int pid) {
        string name=Inbox(pid);
        if(name!="")return name;
        try {
            using(var p=Process.GetProcessById(pid)){
                if(!String.Equals(p.MainModule.FileName,Path.Combine(Environment.SystemDirectory,"ApplicationFrameHost.exe"),StringComparison.OrdinalIgnoreCase)) return "";
            }
            EnumChildWindows(h,(child,arg)=>{
                int owner;
                GetWindowThreadProcessId(child,out owner);
                if(owner!=pid && Inbox(owner)=="Calculator") name="Calculator";
                return name=="";
            },IntPtr.Zero);
        } catch {}
        return name;
    }
    static void Check(IntPtr h,Request q) {
        int pid;
        if (IsIconic(h)) throw new Exception("The shared window is minimized. Restore it before retrying.");
        if (!Allowed(h,out pid) || pid!=q.pid || Title(h)!=q.title || (!String.IsNullOrEmpty(q.inbox) && InboxWindow(h,pid)!=q.inbox)) throw new Exception("The shared window changed. Choose it again.");
    }
    static string Photo(IntPtr h) {
        Rect r;
        if(!GetWindowRect(h,out r)) return null;
        int w=r.R-r.L, height=r.B-r.T;
        if (w<10 || height<10 || (long)w*height>26000000) return null;
        using(var image=new Bitmap(w,height,PixelFormat.Format24bppRgb)) {
            using(var g=Graphics.FromImage(image)) {
                var dc=g.GetHdc();
                try { if(!PrintWindow(h,dc,2)) return null; }
                finally { g.ReleaseHdc(dc); }
            }
            double scale=Math.Min(1,Math.Min(1080.0/w,760.0/height));
            using(var small=new Bitmap(image,Math.Max(1,(int)(w*scale)),Math.Max(1,(int)(height*scale))))
            using(var stream=new MemoryStream()) {
                small.Save(stream,ImageFormat.Jpeg);
                return Convert.ToBase64String(stream.ToArray());
            }
        }
    }
    static bool Sensitive(string name) {
        return Regex.IsMatch(name,@"(?i)pass(word|code)|\bpin\b|card number|secret|verification code|security code|one.time|address and search|address bar|command line|terminal");
    }
    static List<Control> Controls(IntPtr h, out bool secret, bool task) {
        var root=AutomationElement.FromHandle(h);
        var list=new List<Control>();
        secret=false;
        var types=new []{ControlType.Button,ControlType.CheckBox,ControlType.RadioButton,ControlType.Edit,
            ControlType.Document,ControlType.Hyperlink,ControlType.TabItem,ControlType.MenuItem,ControlType.ListItem,ControlType.ComboBox};
        if(task) types=types.Concat(new[]{ControlType.Text}).ToArray();
        var filter=new OrCondition(types.Select(t=>(Condition)new PropertyCondition(AutomationElement.ControlTypeProperty,t)).ToArray());
        var nodes=root.FindAll(TreeScope.Descendants,new AndCondition(filter,new PropertyCondition(AutomationElement.IsOffscreenProperty,false)));
        Rect rect; GetWindowRect(h,out rect);
        foreach(AutomationElement node in nodes) {
            var info=node.Current;
            var box=info.BoundingRectangle;
            if (box.IsEmpty || box.Width<3 || box.Height<3 || box.Left>=rect.R || box.Top>=rect.B || box.Right<=rect.L || box.Bottom<=rect.T) continue;
            var kind=info.ControlType.ProgrammaticName.Substring(12);
            var name=(info.Name??"").Trim();
            if (info.IsPassword || (kind=="Edit" && Sensitive(name) && !Regex.IsMatch(name,@"(?i)address"))) { secret=true; continue; }
            if (list.Count>=100 || !info.IsEnabled || Sensitive(name) || Regex.IsMatch(name,@"[\u0000-\u001f\u202a-\u202e\u2066-\u2069]")) continue;
            int processId; GetWindowThreadProcessId(h,out processId);
            var editable=kind=="Edit" || (kind=="Document" && Inbox(processId)=="Notepad");
            if (kind=="Document" && !editable) continue;
            if (name.Length==0) name=kind;
            if(task && name.Length>85 && kind!="Text") continue;
            if(name.Length>85) name=name.Substring(0,85);
            string key=String.Join(".",node.GetRuntimeId())+"|"+kind+"|"+name;
            list.Add(new Control{node=node,key=key,name=name,kind=kind,editable=editable,readable=editable || kind=="Text"});
        }
        return list;
    }
    static void FocusTarget(IntPtr h,Request q) {
            Check(h,q);
            if(GetForegroundWindow()!=h) {
                SetForegroundWindow(h);
                for(int retry=0;retry<8 && GetForegroundWindow()!=h;retry++){ Check(h,q); Thread.Sleep(45); }
                if(GetForegroundWindow()!=h) {
                    Check(h,q);
                    try { AutomationElement.FromHandle(h).SetFocus(); }
                    catch(InvalidOperationException) { Guard(h,q); }
                    catch(System.Runtime.InteropServices.COMException) { Guard(h,q); }
                    for(int retry=0;retry<10 && GetForegroundWindow()!=h;retry++){ Check(h,q); Thread.Sleep(50); }
                }
            }
            Guard(h,q);
    }
    static void Guard(IntPtr h,Request q) {
        Check(h,q);
        if((GetAsyncKeyState(27)&0x8000)!=0) throw new Exception("Escape pressed. Stopped.");
        if(GetForegroundWindow()!=h)
            throw new Exception("Windows could not keep the selected window in front. Bring it forward and retry the unfinished step.");
    }
    static void Inject(Input[] inputs) {
        if(SendInput((uint)inputs.Length,inputs,Marshal.SizeOf(typeof(Input)))!=inputs.Length)
            throw new Exception("Windows blocked input.");
    }
    static string ReadValue(Control c) {
        if(!c.readable || c.node.Current.IsOffscreen || c.node.Current.IsPassword || Sensitive(c.node.Current.Name??"")) throw new Exception("This field is protected.");
        object pattern;
        if(c.kind=="Text") return c.node.Current.Name??"";
        if(c.node.TryGetCurrentPattern(ValuePattern.Pattern,out pattern)) return ((ValuePattern)pattern).Current.Value??"";
        if(c.node.TryGetCurrentPattern(TextPattern.Pattern,out pattern))
            return ((TextPattern)pattern).DocumentRange.GetText(502).TrimEnd('\r','\n');
        throw new Exception("This app cannot expose the field text.");
    }
    static object Dictation(Request q) {
        if(q.op=="dictationInsert"){
            for(int i=0;i<30 && new[]{16,17,18,91,92}.Any(k=>(GetAsyncKeyState(k)&0x8000)!=0);i++) Thread.Sleep(20);
        }
        var window=GetForegroundWindow();
        int owner;
        if(!Allowed(window,out owner)) throw new Exception("Choose a supported text field.");
        var field=AutomationElement.FocusedElement;
        if(field==null) throw new Exception("Focus a text field first.");
        var info=field.Current;
        if(info.ProcessId!=owner || info.IsPassword || info.IsOffscreen || !info.IsEnabled ||
           !info.HasKeyboardFocus || Sensitive(info.Name??"") || Sensitive(info.AutomationId??"") ||
           (info.ControlType!=ControlType.Edit && info.ControlType!=ControlType.Document))
            throw new Exception("This field is protected or unavailable.");
        object value,pattern;
        bool editable=false,caret=false;
        if(field.TryGetCurrentPattern(ValuePattern.Pattern,out value)){
            if(((ValuePattern)value).Current.IsReadOnly) throw new Exception("This field is read only.");
            editable=true;
        }
        if(field.TryGetCurrentPattern(TextPattern.Pattern,out pattern)){
            var ranges=((TextPattern)pattern).GetSelection();
            if(ranges.Length!=1 || ranges[0].GetText(1).Length>0) throw new Exception("Place the cursor without selecting text.");
            caret=true;
            if(!editable) editable=Object.Equals(ranges[0].GetAttributeValue(TextPattern.IsReadOnlyAttribute),false);
        }
        if(!editable || (!caret && !String.IsNullOrEmpty(((ValuePattern)value).Current.Value)))
            throw new Exception("Choose an editable field with a visible insertion point.");
        string key=String.Join(".",field.GetRuntimeId())+"|"+info.AutomationId+"|"+info.Name;
        if(GetForegroundWindow()!=window || !field.Current.HasKeyboardFocus)throw new Exception("Focus changed.");
        if(q.op=="dictationTarget")return new {pid=owner,handle=window.ToInt64(),title=Title(window),key=key};
        if(q.handle!=window.ToInt64()||key!=q.key||q.pid!=owner||String.IsNullOrWhiteSpace(q.text)||q.text.Length>240||
          q.text.Any(Char.IsControl)||Regex.IsMatch(q.text,@"[\u2028-\u202e\u2066-\u2069]"))
            throw new Exception("Dictation target or text changed.");
        var inputs=new List<Input>();
        foreach(char c in q.text){
            inputs.Add(new Input{type=1,scan=c,flags=4});
            inputs.Add(new Input{type=1,scan=c,flags=6});
        }
        Guard(window,q);
        if(new[]{16,17,18,91,92}.Any(k=>(GetAsyncKeyState(k)&0x8000)!=0)||!field.Current.HasKeyboardFocus||
           !Automation.Compare(AutomationElement.FocusedElement,field)||field.Current.IsPassword)
            throw new Exception("The field changed or a key is held.");
        Inject(inputs.ToArray());
        return new {ok=true};
    }
    static object Run(Request q) {
        if(q.op=="dictationTarget"||q.op=="dictationInsert")return Dictation(q);
        if(q.op=="selection"){
            var window=GetForegroundWindow();int owner;
            if(!Allowed(window,out owner))throw new Exception("Choose a supported window.");
            var e=AutomationElement.FocusedElement;object pat;
            if(e==null||e.Current.ProcessId!=owner||e.Current.IsPassword||Sensitive(e.Current.Name??"")||!e.TryGetCurrentPattern(TextPattern.Pattern,out pat))
                throw new Exception("Select readable text first.");
            var ranges=((TextPattern)pat).GetSelection();
            if(ranges.Length!=1||GetForegroundWindow()!=window)throw new Exception("Select one passage.");
            var text=ranges[0].GetText(4000);
            if(String.IsNullOrWhiteSpace(text))throw new Exception("Select text in a supported window.");
            return new {text=text};
        }
        if(q.op=="list" || q.op=="browsers") {
            var items=new List<object>();
            EnumWindows((window,arg)=>{
                int pid;
                if (Allowed(window,out pid)) {
                    if(q.op=="browsers") {
                        string browser=BrowserName(pid);
                        if(browser!="")items.Add(new {handle=window.ToInt64(),pid=pid,title=Title(window),browser=browser});
                    } else items.Add(new {handle=window.ToInt64(),pid=pid,title=Title(window),inbox=InboxWindow(window,pid)});
                }
                return items.Count<60;
            },IntPtr.Zero);
            return new {windows=items};
        }
        IntPtr h=new IntPtr(q.handle);
        Check(h,q);
        bool secret;
        var controls=Controls(h,out secret,q.task);
        if(secret) throw new Exception("A protected field is visible. Choose a different window.");
        if(q.op=="browser"){
            if(BrowserName(q.pid)=="")throw new Exception("Share a Firefox, Brave or Chrome window.");
            var commands=new Dictionary<string,ushort[]>{
              {"go back",new ushort[]{18,37}},{"go forward",new ushort[]{18,39}},
              {"next tab",new ushort[]{17,9}},{"previous tab",new ushort[]{17,16,9}},
              {"scroll down",new ushort[]{34}},{"scroll up",new ushort[]{33}}
            };
            if(!commands.ContainsKey(q.text))throw new Exception("Unsupported browser action.");
            FocusTarget(h,q);
            foreach(int mod in new[]{16,17,18,91,92}) if((GetAsyncKeyState(mod)&0x8000)!=0)throw new Exception("Release modifier keys first.");
            var batch=new List<Input>();
            foreach(ushort key in commands[q.text])batch.Add(new Input{type=1,vk=key});
            foreach(ushort key in commands[q.text].Reverse())batch.Add(new Input{type=1,vk=key,flags=2});
            Guard(h,q);Inject(batch.ToArray());
            return new {ok=true};
        }
        if(q.op=="scan" || q.op=="inspect") {
            var image=q.op=="scan"?Photo(h):null;
            Check(h,q);
            return new {controls=controls,image=image};
        }
        if(q.task && q.op=="focus") {
            FocusTarget(h,q);
            return new {ok=true};
        }
        if(q.op!="click" && q.op!="move" && q.op!="type" && !(q.task && (q.op=="read" || q.op=="write" || q.op=="invoke"))) throw new Exception("Unknown action.");
        var match=controls.Where(c=>c.key==q.key).ToArray();
        if(match.Length!=1) throw new Exception("The selected control changed. Refresh the window.");
        var control=match[0];
        var node=control.node;
        if(q.task && (q.op=="read" || q.op=="write" || q.op=="invoke")) {
            Check(h,q);
            if(node.Current.IsOffscreen || node.Current.IsPassword || !node.Current.IsEnabled || Sensitive(node.Current.Name??""))
                throw new Exception("Control unavailable.");
            if(q.op=="read") return new {text=ReadValue(control)};
            FocusTarget(h,q);
            if(!node.Current.IsEnabled || node.Current.IsOffscreen || node.Current.IsPassword || Sensitive(node.Current.Name??"")
               || ((node.Current.Name??"").Trim().Length>0 && node.Current.Name.Trim()!=control.name))
                throw new Exception("Control changed. Stopped.");
            object pattern;
            if(q.op=="invoke") {
                Guard(h,q);
                if(node.TryGetCurrentPattern(InvokePattern.Pattern,out pattern)) ((InvokePattern)pattern).Invoke();
                else if(node.TryGetCurrentPattern(SelectionItemPattern.Pattern,out pattern)) ((SelectionItemPattern)pattern).Select();
                else if(node.TryGetCurrentPattern(TogglePattern.Pattern,out pattern)) ((TogglePattern)pattern).Toggle();
                else if(control.editable) { Guard(h,q);node.SetFocus(); }
                else throw new Exception("This app does not expose an accessible click. Try single-window mode.");
                Thread.Sleep(200);
                return new {ok=true};
            }
            if(!control.editable || String.IsNullOrWhiteSpace(q.text) || q.text.Length>500 || q.text.Any(Char.IsControl))
                throw new Exception("Choose a plain text field.");
            if(ReadValue(control).Length!=0) throw new Exception("The field contains text. I left it unchanged.");
            if(node.TryGetCurrentPattern(ValuePattern.Pattern,out pattern) && !((ValuePattern)pattern).Current.IsReadOnly) {
                Guard(h,q);
                ((ValuePattern)pattern).SetValue(q.text);
                Thread.Sleep(160);
                if(ReadValue(control)!=q.text) throw new Exception("The app did not confirm the text. Check the field before retrying.");
                return new {ok=true};
            }
            if(Inbox(q.pid)!="Notepad") throw new Exception("This app does not support verified writing.");
            q.op="type";
        }
        if(q.activate) FocusTarget(h,q);
        Guard(h,q);
        if(node.Current.IsOffscreen || node.Current.IsPassword || !node.Current.IsEnabled) throw new Exception("Control unavailable.");
        if(q.op=="type") {
            if(!control.editable || String.IsNullOrEmpty(q.text) || q.text.Length>500 || q.text.Any(Char.IsControl)) throw new Exception("Choose a plain text field.");
            node.SetFocus();
            Thread.Sleep(120);
            var focused=AutomationElement.FocusedElement;
            if(!Automation.Compare(node,focused) || focused.Current.IsPassword || Sensitive(focused.Current.Name??""))
                throw new Exception("The text field could not receive focus.");
            object value;
            if(node.TryGetCurrentPattern(ValuePattern.Pattern,out value) && ((ValuePattern)value).Current.IsReadOnly)
                throw new Exception("This field is read only.");
            var keys=new List<Input>();
            foreach(char ch in q.text) {
                keys.Add(new Input{type=1,scan=ch,flags=4});
                keys.Add(new Input{type=1,scan=ch,flags=6});
            }
            Guard(h,q);
            if(!node.Current.HasKeyboardFocus) throw new Exception("The field lost focus.");
            if(new[]{16,17,18,91,92}.Any(k=>(GetAsyncKeyState(k)&0x8000)!=0)) throw new Exception("Release modifier keys and try again.");
            if(q.task && ReadValue(control).Length!=0) throw new Exception("Field changed.");
            Inject(keys.ToArray());
            if(q.task) { Thread.Sleep(200); if(ReadValue(control)!=q.text) throw new Exception("Check the result before retrying."); }
        } else {
            System.Windows.Point position;
            if(!node.TryGetClickablePoint(out position)) throw new Exception("This control is covered.");
            var point=new Point((int)position.X,(int)position.Y);
            if(GetAncestor(WindowFromPoint(point),2)!=h || !SetCursorPos(point.X,point.Y)) throw new Exception("The window is covered.");
            Thread.Sleep(80);
            Guard(h,q);
            if(q.op=="click") {
                if(new[]{16,17,18,91,92}.Any(k=>(GetAsyncKeyState(k)&0x8000)!=0)) throw new Exception("Release modifier keys and try again.");
                if(System.Windows.Forms.Cursor.Position!=point || GetAncestor(WindowFromPoint(point),2)!=h || !node.Current.BoundingRectangle.Contains(position))
                    throw new Exception("The pointer or window moved. Stopped.");
                var hit=AutomationElement.FromPoint(position);
                for(int i=0;hit!=null && i<6 && !Automation.Compare(hit,node);i++) hit=TreeWalker.ControlViewWalker.GetParent(hit);
                if(hit==null || !Automation.Compare(hit,node)) throw new Exception("The target changed before clicking.");
                Guard(h,q);
                Inject(new[]{new Input{mouseFlags=2},new Input{mouseFlags=4}});
            }
        }
        Thread.Sleep(180);
        return new {ok=true};
    }
    [MTAThread] static void Main() {
        Console.InputEncoding=new UTF8Encoding(false);
        Console.OutputEncoding=new UTF8Encoding(false);
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        var js=new JavaScriptSerializer{MaxJsonLength=5000000};
        try { Console.Write(js.Serialize(Run(js.Deserialize<Request>(Console.In.ReadToEnd())))); }
        catch(Exception ex) {
            Console.Write(js.Serialize(new {error=ex.GetType()==typeof(Exception)?ex.Message:"Windows could not read that control. Refresh and try again."}));
        }
    }
}
