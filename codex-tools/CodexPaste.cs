using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Diagnostics;
using System.Windows.Forms;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;

public static class Markdown {
    // Shield literal regions before interpreting delimiters or guessing structure.
    static readonly Regex literal = new Regex(
        @"(?ms)\A---[ \t]*\n.*?^(?:---|\.\.\.)[ \t]*$|^ {0,3}(?<f>`{3,}|~{3,})[^\n]*\n.*?(?:^ {0,3}\k<f>[`~]*[ \t]*$|\z)|<(?<tag>pre|code)\b[^>]*>.*?</\k<tag>>|(?<ticks>`+)[^\n]*?\k<ticks>(?!`)|(?<!\\)\$\$.*?(?<!\\)\$\$|(?<![\\$])\$(?![\s$])[^$\n]*?(?<![\\\s])\$(?!\$)|(?:[A-Za-z]:\\|\\\\)[^\s，。；]*|(?<!\\)\\(?:\[(?<block>.*?)(?<!\\)\\\]|\((?<inline>[^\n]+?)(?<!\\)\\\))",
        RegexOptions.None,TimeSpan.FromSeconds(3));
    static bool Is(string s,string pat){return Regex.IsMatch(s,pat);}
    static bool Heading(string s){return s.Length<70 && Is(s,@"^(?:\d+(?:\.\d+){1,3}\s+|[一二三四五六七八九十百]+、)\S[^。；]*$");}
    static bool Row(string s){return Is(s,@"^[^ \t|][^\t]*\t[^\t]+") && !s.Contains("|");}
    static bool Art(string s){return Is(s,@"[░▒▓█─│└∿]");}
    static bool ListLine(string s){return Is(s,@"^[-+*] +\S");}
    public static string Convert(string text,bool recover){
        string nl=text.Contains("\r\n")?"\r\n":"\n";
        string key="\uE000"+Guid.NewGuid().ToString("N");
        var tokens=new List<string>();
        string input=text.Replace("\r\n","\n");
        string s=literal.Replace(input,delegate(Match m){
            string v=m.Value;
            bool display=m.Groups["block"].Success;
            if(display)v="$$\n"+m.Groups["block"].Value.Trim()+"\n$$";
            if(m.Groups["inline"].Success)v="$"+m.Groups["inline"].Value.Trim()+"$";
            string id=key+tokens.Count+"\uE001";
            tokens.Add(v);
            if(display){
                string before=m.Index==0?"":input[m.Index-1]!='\n'?"\n\n":m.Index>1 && input[m.Index-2]!='\n'?"\n":"";
                int end=m.Index+m.Length;
                string after=end==input.Length?"":input[end]!='\n'?"\n\n":end+1<input.Length && input[end+1]!='\n'?"\n":"";
                return before+id+after;
            }
            return id;
        });
        if(recover){
            string[] a=s.Split('\n');
            var b=new List<string>();
            Action gap=delegate{if(b.Count>0 && b[b.Count-1]!="")b.Add("");};
            for(int i=0;i<a.Length;i++){
                string l=a[i],next=i+1<a.Length?a[i+1]:"";
                if(Heading(l)||(i==0 && Heading(next) && Is(l,@"^[\p{L}][^。！？\t]{1,55}$"))||
                   (i>0 && a[i-1]=="" && Row(next) && Is(l,@"^[\p{L}][^。！？\t]{1,36}$"))){
                    gap();b.Add((i==0&&!Heading(l)?"# ":Heading(l)&&!Is(l,@"^\d")?"## ":"### ")+l);
                    if(next!="")gap();continue;
                }
                int j=i+1;
                if(Row(l)){
                    int n=l.Split('\t').Length;
                    while(j<a.Length && Row(a[j]) && a[j].Split('\t').Length==n)j++;
                    if(j-i>=2){
                        gap();
                        for(int k=i;k<j;k++){
                            b.Add("| "+a[k].Replace("\t"," | ")+" |");
                            if(k==i)b.Add("|"+new StringBuilder().Insert(0," --- |",n));
                        }
                        i=j-1;if(j<a.Length && a[j]!="")gap();continue;
                    }
                }
                j=i;
                if(Is(l,@"\S {3,}\S") && !Art(l)){j++;if(j<a.Length && a[j]=="")j++;}
                int start=j;
                while(j<a.Length && Art(a[j]))j++;
                if(j-start>=2){
                    gap();b.Add("```text");for(;i<j;i++)b.Add(a[i]);i--;
                    b.Add("```");if(j<a.Length && a[j]!="")gap();continue;
                }
                if(i>0 && l!="" && a[i-1]!="" && ListLine(l)!=ListLine(a[i-1]) && !Char.IsWhiteSpace(l[0]))gap();
                b.Add(l);
            }
            s=String.Join("\n",b);
        }
        return Regex.Replace(s,key+@"(\d+)\uE001",m=>tokens[int.Parse(m.Groups[1].Value)]).Replace("\n",nl);
    }
    public static string FileCopy(string path,bool recover){
        if(!String.Equals(Path.GetExtension(path),".md",StringComparison.OrdinalIgnoreCase))throw new IOException("仅支持 Markdown 文件");
        string result=Convert(File.ReadAllText(path,new UTF8Encoding(false,true)),recover);
        string dest=Path.ChangeExtension(path,"Codex.md");
        for(int n=2;File.Exists(dest);n++)dest=Path.ChangeExtension(path,"Codex-"+n+".md");
        using(var stream=new FileStream(dest,FileMode.CreateNew,FileAccess.Write))
        using(var writer=new StreamWriter(stream,new UTF8Encoding(false)))writer.Write(result);
        return dest;
    }
}

class PasteWindow : NativeWindow, IDisposable {
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w,out int pid);
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h,int id,uint mod,uint vk);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h,int id);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    readonly NotifyIcon icon=new NotifyIcon();
    readonly System.Windows.Forms.Timer poll=new System.Windows.Forms.Timer();
    bool registered,conflict;
    IntPtr last;
    bool active;
    readonly MenuItem recover=new MenuItem("尝试恢复标题、表格与字符图");
    static bool IsTypora(IntPtr win){
        int pid;GetWindowThreadProcessId(win,out pid);
        try{using(var p=Process.GetProcessById(pid))return p.ProcessName.Equals("Typora",StringComparison.OrdinalIgnoreCase);}
        catch{return false;}
    }
    public PasteWindow(){
        CreateHandle(new CreateParams());
        recover.Checked=true;
        recover.Click+=delegate{recover.Checked=!recover.Checked;};
        icon.Text="Codex Paste · Typora  Ctrl+Alt+V";
        icon.Icon=SystemIcons.Information;
        icon.ContextMenu=new ContextMenu(new MenuItem[]{
            recover,new MenuItem("批量转换为副本…",delegate{Batch();}),
            new MenuItem("使用说明",delegate{Process.Start(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"使用说明.md"));}),
            new MenuItem("退出",delegate{Application.ExitThread();})});
        icon.DoubleClick+=delegate{Batch();};
        icon.Visible=true;
        poll.Interval=150;
        poll.Tick+=delegate{
            IntPtr w=GetForegroundWindow();
            if(w!=last){last=w;active=IsTypora(w);}
            if(active && !registered){
                registered=RegisterHotKey(Handle,1,0x4003,0x56);
                if(!registered&&!conflict)Notice("Ctrl+Alt+V 已被占用。仍可使用批量转换。");
                conflict=!registered;
            }
            if(!active && registered){UnregisterHotKey(Handle,1);registered=false;}
        };
        poll.Start();
    }
    void Notice(string s){icon.ShowBalloonTip(3000,"Codex Paste",s,ToolTipIcon.Info);}
    void Batch(){
        using(var dlg=new OpenFileDialog{Filter="Markdown|*.md",Multiselect=true}){
            if(dlg.ShowDialog()!=DialogResult.OK)return;
            int count=0;var errors=new List<string>();
            foreach(var f in dlg.FileNames)try{Markdown.FileCopy(f,recover.Checked);count++;}
            catch(Exception ex){errors.Add(Path.GetFileName(f)+" — "+ex.Message);}
            MessageBox.Show("已在原目录创建 "+count+" 份副本。\n"+String.Join("\n",errors),"Codex Paste");
        }
    }
    // No clipboard monitoring. Only act on a deliberate hotkey in the same foreground window.
    protected override void WndProc(ref Message msg){
        if(msg.Msg!=0x312){base.WndProc(ref msg);return;}
        IntPtr w=GetForegroundWindow();
        if(!IsTypora(w))return;
        try{
            for(int i=0;i<120 && (GetAsyncKeyState(17)<0||GetAsyncKeyState(18)<0||GetAsyncKeyState(86)<0);i++)Thread.Sleep(15);
            if(GetAsyncKeyState(17)<0||GetAsyncKeyState(18)<0||GetAsyncKeyState(86)<0)return;
            uint seq=GetClipboardSequenceNumber();
            string text=Clipboard.GetText();
            if(text.Length==0){Notice("请先复制 Markdown 文本。");return;}
            string result=Markdown.Convert(text,recover.Checked);
            if(GetForegroundWindow()!=w || seq!=GetClipboardSequenceNumber())return;
            Clipboard.SetText(result);
            if(GetForegroundWindow()==w)SendKeys.SendWait("^v");
        }catch(Exception ex){Notice(ex.Message);}
    }
    public void Dispose(){poll.Dispose();if(registered)UnregisterHotKey(Handle,1);icon.Visible=false;icon.Dispose();DestroyHandle();}
    [STAThread] public static int Main(string[] args){
        if(args.Length>0){
            try{foreach(string f in args)Markdown.FileCopy(f,true);return 0;}
            catch(Exception e){MessageBox.Show(e.Message,"Codex Paste");return 1;}
        }
        bool fresh;
        using(var guard=new Mutex(true,@"Local\TyporaCodexPaste2026",out fresh)){
            if(!fresh)return 0;
            Application.EnableVisualStyles();
            using(var form=new PasteWindow())Application.Run();
        }
        return 0;
    }
}
