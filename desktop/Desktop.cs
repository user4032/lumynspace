using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Lumyn {
  public static class DesktopPolicy {
    public const string Origin = "https://lumyn.space";
    public const string AuthHost = "vzsybzyqxoevasljkwne.supabase.co";
    public static bool IsAppUrl(string value, string origin) {
      Uri url, allowed;
      return Uri.TryCreate(value, UriKind.Absolute, out url) && Uri.TryCreate(origin, UriKind.Absolute, out allowed)
        && url.Scheme == allowed.Scheme && url.Host == allowed.Host && url.Port == allowed.Port && url.UserInfo == "";
    }
    public static bool IsOAuthUrl(string value, int port, string state) {
      Uri url;
      if (!Uri.TryCreate(value, UriKind.Absolute, out url) || value.Length > 8192 || url.Scheme != "https" || url.Host != AuthHost || url.Port != 443 || url.UserInfo != "" || url.AbsolutePath != "/auth/v1/authorize") return false;
      var query = HttpUtility.ParseQueryString(url.Query);
      if (query["provider"] != "google" && query["provider"] != "github") return false;
      if (!Regex.IsMatch(query["code_challenge"] ?? "", "^[A-Za-z0-9_-]{43}$") || !String.Equals(query["code_challenge_method"], "s256", StringComparison.OrdinalIgnoreCase)) return false;
      Uri callback;
      if (!Uri.TryCreate(query["redirect_to"], UriKind.Absolute, out callback) || !IsAppUrl(callback.AbsoluteUri, Origin) || callback.AbsolutePath != "/auth/callback") return false;
      var args = HttpUtility.ParseQueryString(callback.Query);
      return args["desktop_port"] == port.ToString() && Equal(args["desktop_state"], state);
    }
    public static bool IsExternalUrl(string value) {
      Uri url;
      return Uri.TryCreate(value,UriKind.Absolute,out url) && (url.Scheme == "mailto" || ((url.Scheme == "https" || url.Scheme == "http") && url.UserInfo == ""));
    }
    public static bool IsInformationUrl(string value, string origin) {
      if (!IsAppUrl(value,origin)) return false;
      string path = new Uri(value).AbsolutePath.TrimEnd('/');
      return path == "/welcome" || path == "/about" || path == "/guidelines" || path == "/terms" || path == "/privacy" || path == "/contact" || path == "/download";
    }
    public static bool IsShellExternalUrl(string value, string origin) {
      return IsExternalUrl(value) && (!IsAppUrl(value,origin) || IsInformationUrl(value,origin));
    }
    public static bool IsWindowCommand(string value) {
      return value == "minimize" || value == "maximize" || value == "close" || value == "back" || value == "forward" || value == "reload" || value == "help" || value == "state";
    }
    public static string ShortcutCommand(int key, bool alt, bool control, bool shift) {
      if (shift) return null;
      if (key == 112 && !alt && !control) return "help";
      if (alt && !control && key == 37) return "back";
      if (alt && !control && key == 39) return "forward";
      if (!alt && ((key == 116 && !control) || (key == 82 && control))) return "reload";
      return null;
    }
    public static bool Equal(string a, string b) {
      if (a == null || b == null || a.Length != b.Length) return false;
      int result = 0; for (int i = 0; i < a.Length; i++) result |= a[i] ^ b[i]; return result == 0;
    }
    public static string Nonce() {
      var bytes = new byte[32]; using (var random = RandomNumberGenerator.Create()) random.GetBytes(bytes);
      return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }
    public static string Completion(string raw, string state) {
      if (raw == null || !raw.StartsWith("/auth/callback?", StringComparison.Ordinal) || raw.Length > 4096) return null;
      Uri url; if (!Uri.TryCreate("http://127.0.0.1" + raw, UriKind.Absolute, out url) || url.AbsolutePath != "/auth/callback") return null;
      var args = HttpUtility.ParseQueryString(url.Query);
      if (!Equal(args["state"], state)) return null;
      string code = args["code"], error = args["error"];
      if (String.IsNullOrEmpty(code) && error != "auth_failed") return null;
      if (!String.IsNullOrEmpty(code) && !Regex.IsMatch(code, "^[A-Za-z0-9._~-]{16,1024}$")) return null;
      string next = args["next"] ?? "/";
      if (!next.StartsWith("/") || next.StartsWith("//") || next.IndexOf('\\') >= 0 || Regex.IsMatch(next, "[\\x00-\\x1f\\x7f]")) next = "/";
      return Origin + "/auth/desktop#state=" + Uri.EscapeDataString(state) + "&next=" + Uri.EscapeDataString(next)
        + (String.IsNullOrEmpty(code) ? "&error=auth_failed" : "&code=" + Uri.EscapeDataString(code));
    }
  }

  public sealed class OAuthLoopback : IDisposable {
    readonly TcpListener listener;
    readonly Action<string> callback;
    readonly SemaphoreSlim slots = new SemaphoreSlim(4);
    readonly string state;
    bool stopped;
    long pendingUntil;
    public int Port { get; private set; }
    public OAuthLoopback(string nonce, Action<string> completed) {
      state = nonce; callback = completed;
      listener = new TcpListener(IPAddress.Loopback, 0); listener.Start(8);
      Port = ((IPEndPoint)listener.LocalEndpoint).Port;
      Listen();
    }
    public void Begin() { Interlocked.Exchange(ref pendingUntil, DateTime.UtcNow.AddMinutes(10).Ticks); }
    async void Listen() {
      while (!stopped) {
        bool retry = false;
        try {
          var connection = await listener.AcceptTcpClientAsync();
          if (!slots.Wait(0)) { connection.Close(); continue; }
          Handle(connection);
        } catch { retry = true; }
        if (retry && !stopped) await Task.Delay(100);
      }
    }
    async void Handle(TcpClient connection) {
      try {
        using (connection) using (var stream = connection.GetStream()) {
          var buffer = new byte[8192]; int length = 0;
          while (length < buffer.Length) {
            var read = stream.ReadAsync(buffer, length, buffer.Length - length);
            if (await Task.WhenAny(read, Task.Delay(5000)) != read) return;
            int count = await read; if (count == 0) return; length += count;
            if (Encoding.ASCII.GetString(buffer, 0, length).Contains("\r\n\r\n")) break;
          }
          string request = Encoding.ASCII.GetString(buffer, 0, length);
          string[] lines = request.Split(new string[] {"\r\n"}, StringSplitOptions.None);
          string[] first = lines[0].Split(' ');
          bool host = false;
          foreach (string line in lines) if (line.Equals("Host: 127.0.0.1:" + Port, StringComparison.OrdinalIgnoreCase)) host = true;
          if (!host || first.Length != 3 || first[0] != "GET") { await Reply(stream, "400 Bad Request", "Некоректний запит.", null); return; }
          if (first[1] == "/complete") { await Reply(stream, "303 See Other", "Поверніться до застосунку Lumyn.", DesktopPolicy.Origin+"/auth/complete"); return; }
          string target = DesktopPolicy.Completion(first[1], state);
          if (target == null || Interlocked.Read(ref pendingUntil) < DateTime.UtcNow.Ticks) { await Reply(stream, "400 Bad Request", "Запит входу застарів. Повторіть вхід у застосунку.", null); return; }
          if (Interlocked.Exchange(ref pendingUntil, 0) < DateTime.UtcNow.Ticks) { await Reply(stream, "409 Conflict", "Цей запит уже оброблено.", null); return; }
          callback(target);
          await Reply(stream, "303 See Other", "Повертаємося до Lumyn…", DesktopPolicy.Origin+"/auth/complete");
        }
      } catch { } finally { slots.Release(); }
    }
    static async Task Reply(NetworkStream stream, string status, string message, string location) {
      string html = "<!doctype html><html lang='uk'><meta charset='utf-8'><meta name='viewport' content='width=device-width'><title>Lumyn</title><style>body{margin:0;background:#080808;color:#fff;font:16px system-ui;min-height:100vh;display:grid;place-items:center}main{max-width:420px;padding:32px;border:1px solid #333;border-radius:24px}h1{font-size:28px}p{color:#aaa;line-height:1.7}</style><main><h1>✦ Lumyn</h1><p>" + HttpUtility.HtmlEncode(message) + "</p></main></html>";
      byte[] body = Encoding.UTF8.GetBytes(html);
      string headers = "HTTP/1.1 " + status + "\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + body.Length + "\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'\r\n" + (location == null ? "" : "Location: " + location + "\r\n") + "\r\n";
      byte[] prefix = Encoding.ASCII.GetBytes(headers); await stream.WriteAsync(prefix, 0, prefix.Length); await stream.WriteAsync(body, 0, body.Length);
    }
    public void Dispose() { stopped = true; listener.Stop(); }
  }

  public sealed class AppWindow : Form {
    readonly WebView2 web = new WebView2();
    readonly Label status = new CaptionLabel();
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    readonly OAuthLoopback oauth;
    readonly string nonce = DesktopPolicy.Nonce();
    readonly string smokeOutput;
    readonly string origin;
    readonly GlassHeader toolbar;
    readonly System.Windows.Forms.Timer timeout = new System.Windows.Forms.Timer();
    bool smokeFinished;
    bool shellReady;
    bool smokeRunning;
    readonly HashSet<Keys> heldShortcuts = new HashSet<Keys>();
    public AppWindow(string output, string testUrl, bool chromeTest = false) {
      Text = "Lumyn"; BackColor = Color.FromArgb(8,8,8); ForeColor = Color.White;
      Width = 1280; Height = 900; MinimumSize = new Size(720,560); StartPosition = FormStartPosition.CenterScreen;
      Padding = new Padding(6);
      Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      smokeOutput = output; origin = testUrl == null ? DesktopPolicy.Origin : new Uri(testUrl).GetLeftPart(UriPartial.Authority);
      if (smokeOutput != null) { Opacity = 0; ShowInTaskbar = false; }
      oauth = new OAuthLoopback(nonce, target => { if (!IsDisposed) BeginInvoke(new Action(() => { web.CoreWebView2.Navigate(target); Activate(); })); });
      toolbar = new GlassHeader(this,status,
        () => { if (web.CoreWebView2 != null && web.CoreWebView2.CanGoBack) web.CoreWebView2.GoBack(); },
        () => { if (web.CoreWebView2 != null) web.CoreWebView2.Reload(); });
      toolbar.Visible = chromeTest;
      status.Text = "";
      web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = BackColor; Controls.Add(web); Controls.Add(toolbar);
      Shown += async (sender, args) => {
        NativeFrame.Apply(this);
        if (chromeTest) { BeginInvoke(new Action(() => CheckChrome(toolbar))); return; }
        await Initialize(testUrl);
      };
      FormClosed += (sender,args) => { oauth.Dispose(); timeout.Stop(); web.Dispose(); };
      timeout.Interval = 45000; timeout.Tick += (sender,args) => FinishSmoke(false,"timeout");
      if (smokeOutput != null) timeout.Start();
      Resize += (sender,args) => PublishWindowState();
      web.KeyDown += (sender,args) => {
        string command=DesktopPolicy.ShortcutCommand(args.KeyValue,args.Alt,args.Control,args.Shift);
        if(command==null)return;
        args.Handled=true;args.SuppressKeyPress=true;
        if(heldShortcuts.Add(args.KeyCode))BeginInvoke(new Action(()=>WindowCommand(command)));
      };
      web.KeyUp += (sender,args) => heldShortcuts.Remove(args.KeyCode);
      Deactivate += (sender,args) => heldShortcuts.Clear();
    }
    async void PublishWindowState() {
      if (!shellReady || web.CoreWebView2 == null) return;
      var state = json.Serialize(new { maximized = WindowState == FormWindowState.Maximized, canGoBack = web.CoreWebView2.CanGoBack, canGoForward = web.CoreWebView2.CanGoForward });
      try { await web.CoreWebView2.ExecuteScriptAsync("window.dispatchEvent(new CustomEvent('lumyn-window-state',{detail:" + state + "}))"); } catch { }
    }
    void WindowCommand(string command) {
      if (!DesktopPolicy.IsWindowCommand(command)) return;
      if (command == "minimize") WindowState = FormWindowState.Minimized;
      else if (command == "maximize") WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
      else if (command == "close") Close();
      else if (command == "back" && web.CoreWebView2 != null && web.CoreWebView2.CanGoBack) web.CoreWebView2.GoBack();
      else if (command == "forward" && web.CoreWebView2 != null && web.CoreWebView2.CanGoForward) web.CoreWebView2.GoForward();
      else if (command == "reload" && web.CoreWebView2 != null) web.CoreWebView2.Reload();
      else if (command == "help") External(DesktopPolicy.Origin+"/contact#support");
      else if (command == "state") PublishWindowState();
    }
    protected override bool ProcessCmdKey(ref Message message, Keys keys) {
      string command=DesktopPolicy.ShortcutCommand((int)(keys & Keys.KeyCode),(keys & Keys.Alt)!=0,(keys & Keys.Control)!=0,(keys & Keys.Shift)!=0);
      if(command==null)return base.ProcessCmdKey(ref message,keys);
      if((message.LParam.ToInt64() & (1L<<30))==0)BeginInvoke(new Action(()=>WindowCommand(command)));
      return true;
    }
    protected override void OnPaintBackground(PaintEventArgs args) {
      base.OnPaintBackground(args);
      if (ClientSize.Width < 1 || ClientSize.Height < 1) return;
      using (var brush = new System.Drawing.Drawing2D.LinearGradientBrush(ClientRectangle,Color.FromArgb(109,116,137),Color.FromArgb(25,28,37),35f))
      using (var pen = new Pen(brush,2)) args.Graphics.DrawRectangle(pen,1,1,ClientSize.Width-3,ClientSize.Height-3);
    }
    protected override void WndProc(ref Message message) {
      if (message.Msg == 0x83 && message.WParam != IntPtr.Zero) { NativeFrame.CalculateClient(ref message,this); message.Result = IntPtr.Zero; return; }
      base.WndProc(ref message);
      if (message.Msg == 0x24) NativeFrame.FitMonitor(ref message,this);
      if (message.Msg == 0x84) {
        long packed = message.LParam.ToInt64();
        var point = PointToClient(new Point((short)(packed & 0xffff),(short)((packed >> 16)&0xffff)));
        int hit = WindowState == FormWindowState.Normal ? NativeFrame.EdgeHit(point,ClientSize,Math.Max(5,DeviceDpi*6/96)) : 1;
        message.Result = new IntPtr(hit == 1 && point.Y < Padding.Top + 64*DeviceDpi/96 ? 2 : hit);
      }
    }
    void CheckChrome(GlassHeader toolbar) {
      try {
        bool max = false, min = false, closed = false;
        if (web.Top != toolbar.Bottom || toolbar.Left != Padding.Left || toolbar.Width != ClientSize.Width-Padding.Horizontal) throw new Exception("Header and web layout overlap");
        foreach (Control control in toolbar.Controls) {
          var button = control as GlassButton; if (button == null) continue;
          if (button.AccessibleName == "Розгорнути") {
            button.PerformClick(); max = WindowState == FormWindowState.Maximized;
            var visible = RectangleToScreen(ClientRectangle);
            if (!Screen.FromHandle(Handle).WorkingArea.Contains(visible)) throw new Exception("Maximized content exceeds working area: " + visible + "; work=" + Screen.FromHandle(Handle).WorkingArea);
            button.PerformClick(); if (WindowState != FormWindowState.Normal) throw new Exception("Restore failed");
          }
          if (button.AccessibleName == "Згорнути") { button.PerformClick(); min = WindowState == FormWindowState.Minimized; WindowState = FormWindowState.Normal; }
        }
        if (!max || !min) throw new Exception("Window commands failed");
        FormClosed += (sender,args) => closed = true;
        foreach (Control control in toolbar.Controls) if (control.AccessibleName == "Закрити") { ((Button)control).PerformClick(); break; }
        if (!closed) throw new Exception("Close command failed");
        File.WriteAllText(smokeOutput,json.Serialize(new { success=true,maximized=max,minimized=min,closed=closed }),new UTF8Encoding(false));
      } catch (Exception error) { File.WriteAllText(smokeOutput,json.Serialize(new {success=false,error=error.Message})); Environment.ExitCode=1; Close(); }
    }
    async Task Initialize(string testUrl) {
      try {
        string profile = smokeOutput == null ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Lumyn","WebView2") : Path.Combine(Path.GetDirectoryName(Path.GetFullPath(smokeOutput)),"smoke-profile");
        Directory.CreateDirectory(profile);
        var environment = await CoreWebView2Environment.CreateAsync(null,profile);
        await web.EnsureCoreWebView2Async(environment);
        web.CoreWebView2.Settings.AreDevToolsEnabled = smokeOutput != null;
        web.CoreWebView2.Settings.IsStatusBarEnabled = false;
        web.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = true;
        web.CoreWebView2.Settings.UserAgent += " LumynDesktop/0.1.5";
        string config = json.Serialize(new { port = oauth.Port, state = nonce, shell = 1, version = "0.1.5" });
        await web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("if(location.origin===" + json.Serialize(origin) + "&&top===self){Object.defineProperty(window,'__LUMYN_DESKTOP__',{value:Object.freeze(" + config + "),writable:false});const mark=()=>document.documentElement.setAttribute('data-lumyn-desktop','true');if(document.documentElement)mark();else new MutationObserver((_,o)=>{if(document.documentElement){mark();o.disconnect()}}).observe(document,{childList:true,subtree:true})}");
        web.CoreWebView2.HistoryChanged += (sender,args) => PublishWindowState();
        web.CoreWebView2.NavigationStarting += (sender,args) => {
          if (DesktopPolicy.IsInformationUrl(args.Uri,origin)) { args.Cancel = true; if (args.IsUserInitiated) External(args.Uri); else BeginInvoke(new Action(()=>web.CoreWebView2.Navigate(origin+"/login"))); return; }
          if (DesktopPolicy.IsAppUrl(args.Uri,origin)) { shellReady = false; toolbar.Visible = false; status.Text = "Завантаження…"; return; }
          args.Cancel = true; if (args.IsUserInitiated) External(args.Uri);
        };
        web.CoreWebView2.NewWindowRequested += (sender,args) => { args.Handled = true; if (args.IsUserInitiated) External(args.Uri); };
        web.CoreWebView2.WebMessageReceived += (sender,args) => {
          if (!DesktopPolicy.IsAppUrl(args.Source,origin) || args.WebMessageAsJson.Length > 10000) return;
          try {
            var value = json.Deserialize<Dictionary<string,object>>(args.WebMessageAsJson);
            string type = value.ContainsKey("type") ? Convert.ToString(value["type"]) : "";
            if (type == "desktop-ready") { shellReady = true; toolbar.Visible = false; PublishWindowState(); return; }
            if (type == "window-command" && value.ContainsKey("command")) {
              string command = Convert.ToString(value["command"]);
              WindowCommand(command);
              return;
            }
            if (type == "open-external" && value.ContainsKey("url")) {
              string url = Convert.ToString(value["url"]);
              if (DesktopPolicy.IsShellExternalUrl(url,origin)) External(url);
              return;
            }
            if (value.ContainsKey("type") && Convert.ToString(value["type"]) == "open-auth" && value.ContainsKey("url")) {
              string url = Convert.ToString(value["url"]);
              if (!DesktopPolicy.IsOAuthUrl(url,oauth.Port,nonce)) return;
              oauth.Begin(); External(url); status.Text = "Завершіть вхід у браузері";
            }
          } catch { }
        };
        web.CoreWebView2.PermissionRequested += (sender,args) => {
          args.State = CoreWebView2PermissionState.Deny;
          if (smokeOutput != null || !DesktopPolicy.IsAppUrl(args.Uri,origin)) return;
          string description = args.PermissionKind == CoreWebView2PermissionKind.Microphone ? "Дозволити Lumyn використовувати мікрофон?" : args.PermissionKind == CoreWebView2PermissionKind.Camera ? "Дозволити Lumyn використовувати камеру?" : args.PermissionKind == CoreWebView2PermissionKind.ClipboardRead ? "Дозволити Lumyn вставити текст із буфера обміну?" : null;
          if (description != null && MessageBox.Show(this,description,"Lumyn",MessageBoxButtons.YesNo,MessageBoxIcon.Question) == DialogResult.Yes) args.State = CoreWebView2PermissionState.Allow;
        };
        web.CoreWebView2.NavigationCompleted += async (sender,args) => {
          status.Text = args.IsSuccess ? "" : "Не вдалося завантажити. Натисніть ↻, щоб повторити.";
          if (!args.IsSuccess) toolbar.Visible = true;
          if (args.IsSuccess && smokeOutput == null && !shellReady) { await Task.Delay(2000); if (!IsDisposed && !shellReady) toolbar.Visible = true; }
          if (smokeOutput != null && !smokeFinished && !smokeRunning) {
            smokeRunning = true;
            if (!args.IsSuccess) { FinishSmoke(false,args.WebErrorStatus.ToString()); return; }
            try {
              for (int attempt=0; attempt<150 && !shellReady; attempt++) await Task.Delay(100);
              if (!shellReady || toolbar.Visible) throw new Exception("Integrated desktop shell did not become ready");
              await web.CoreWebView2.ExecuteScriptAsync("document.querySelector('[data-window-command=maximize]').click()"); await Task.Delay(100);
              if (WindowState != FormWindowState.Maximized) throw new Exception("Web maximize command failed");
              await web.CoreWebView2.ExecuteScriptAsync("document.querySelector('[data-window-command=maximize]').click()"); await Task.Delay(100);
              if (WindowState != FormWindowState.Normal) throw new Exception("Web restore command failed");
              await web.CoreWebView2.ExecuteScriptAsync("document.querySelector('[data-window-command=minimize]').click()"); await Task.Delay(100);
              if (WindowState != FormWindowState.Minimized) throw new Exception("Web minimize command failed");
              WindowState = FormWindowState.Normal;
              await web.CoreWebView2.ExecuteScriptAsync("history.pushState(null,'',location.pathname+'?desktop_history_probe=1')");await Task.Delay(150);
              if(!web.CoreWebView2.CanGoBack)throw new Exception("History back did not become available");
              WindowCommand("back");await Task.Delay(250);
              if(await web.CoreWebView2.ExecuteScriptAsync("location.search.includes('desktop_history_probe')")!="false")throw new Exception("History back failed");
              if(!web.CoreWebView2.CanGoForward)throw new Exception("History forward did not become available");
              WindowCommand("forward");await Task.Delay(250);
              if(await web.CoreWebView2.ExecuteScriptAsync("location.search.includes('desktop_history_probe')")!="true")throw new Exception("History forward failed");
              WindowCommand("back");await Task.Delay(250);
              string result = await web.CoreWebView2.ExecuteScriptAsync("JSON.stringify({origin:location.origin,path:location.pathname,title:document.title,bridge:!!window.__LUMYN_DESKTOP__,native:!!window.chrome.webview,windowBars:[...document.querySelectorAll('.desktop-window-buttons')].filter(e=>e.getBoundingClientRect().height>0).length})");
              var page = json.Deserialize<Dictionary<string,object>>(json.Deserialize<string>(result));
              if (Convert.ToInt32(page["windowBars"]) != 1) throw new Exception("Expected one visible integrated title bar");
              FinishSmoke(true,result);
            } catch (Exception error) { FinishSmoke(false,error.GetType().Name+": "+error.Message); }
          }
        };
        web.CoreWebView2.Navigate(testUrl ?? DesktopPolicy.Origin + "/");
      } catch (Exception error) {
        if (smokeOutput != null) { FinishSmoke(false,error.GetType().Name + ": " + error.Message); return; }
        toolbar.Visible = true; status.Text = "Не вдалося запустити Lumyn.";
        if (MessageBox.Show(this,"Для Lumyn потрібен Microsoft Edge WebView2 Runtime. Відкрити офіційну сторінку завантаження?","Lumyn",MessageBoxButtons.YesNo,MessageBoxIcon.Information) == DialogResult.Yes) External("https://developer.microsoft.com/microsoft-edge/webview2/");
      }
    }
    void External(string value) {
      if (smokeOutput != null) return;
      if (!DesktopPolicy.IsExternalUrl(value)) return;
      try { Process.Start(new ProcessStartInfo(value) { UseShellExecute = true }); } catch { status.Text = "Не вдалося відкрити посилання у браузері."; }
    }
    void FinishSmoke(bool success, string details) {
      if (smokeFinished || smokeOutput == null) return;
      smokeFinished = true; timeout.Stop();
      File.WriteAllText(smokeOutput,json.Serialize(new { success = success, details = details, runtime = web.CoreWebView2 == null ? null : web.CoreWebView2.Environment.BrowserVersionString }),new UTF8Encoding(false));
      Environment.ExitCode = success ? 0 : 1; Close();
    }
  }
  public static class Program {
    [STAThread] public static void Main(string[] args) {
      string output = null, testUrl = null;
      bool chromeTest = args.Length >= 2 && args[0] == "--chrome-test";
      if (args.Length >= 2 && (args[0] == "--smoke-test" || chromeTest)) output = Path.GetFullPath(args[1]);
      if (output != null && args.Length >= 4 && args[2] == "--url") {
        Uri target;
        if (!Uri.TryCreate(args[3],UriKind.Absolute,out target) || target.Scheme != "http" || target.Host != "127.0.0.1") { Environment.ExitCode = 2; return; }
        testUrl = target.AbsoluteUri;
      }
      Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
      Application.Run(new AppWindow(output,testUrl,chromeTest));
    }
  }
}
