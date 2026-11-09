using System;
using System.Net;
using System.Threading;
using System.Web;
using System.Drawing;
using System.Windows.Forms;
using System.IO;

namespace Lumyn {
  public static class PolicyTests {
    static void Check(bool value, string message) { if (!value) throw new Exception(message); }
    [STAThread] public static void Main() {
      string state = DesktopPolicy.Nonce(), challenge = DesktopPolicy.Nonce();
      string callback = DesktopPolicy.Origin + "/auth/callback?desktop_port=49152&desktop_state=" + state;
      string auth = "https://" + DesktopPolicy.AuthHost + "/auth/v1/authorize?provider=google&code_challenge=" + challenge + "&code_challenge_method=s256&redirect_to=" + Uri.EscapeDataString(callback);
      Check(DesktopPolicy.IsOAuthUrl(auth,49152,state),"PKCE authorization URL should pass");
      Check(!DesktopPolicy.IsOAuthUrl(auth.Replace(DesktopPolicy.AuthHost,DesktopPolicy.AuthHost + ".evil.test"),49152,state),"lookalike hosts must fail");
      Check(!DesktopPolicy.IsOAuthUrl(auth.Replace("s256","plain"),49152,state),"plain challenge must fail");
      Check(!DesktopPolicy.IsOAuthUrl(auth,49153,state),"foreign callback port must fail");
      Check(!DesktopPolicy.IsAppUrl("https://lumyn.space.evil.test",DesktopPolicy.Origin),"foreign app origin must fail");
      Check(!DesktopPolicy.IsAppUrl("file:///C:/Windows/win.ini",DesktopPolicy.Origin),"file navigation must fail");
      Check(DesktopPolicy.IsExternalUrl("mailto:privacy@lumyn.space"),"email links must remain usable");
      Check(!DesktopPolicy.IsExternalUrl("javascript:alert(1)"),"script URLs must not launch an external application");
      Check(DesktopPolicy.IsShellExternalUrl("https://lumyn.space/privacy?from=desktop#data",DesktopPolicy.Origin),"public information opens externally");
      Check(DesktopPolicy.IsShellExternalUrl("https://lumyn.space/contact#support",DesktopPolicy.Origin),"support opens externally");
      Check(!DesktopPolicy.IsShellExternalUrl("https://lumyn.space/messages/123",DesktopPolicy.Origin),"private application routes stay inside");
      Check(!DesktopPolicy.IsShellExternalUrl("https://lumyn.space/privacy-settings",DesktopPolicy.Origin),"only exact public routes leave the app");
      Check(!DesktopPolicy.IsShellExternalUrl("file:///C:/Windows/win.ini",DesktopPolicy.Origin),"native external bridge rejects local files");
      Check(DesktopPolicy.IsWindowCommand("maximize") && !DesktopPolicy.IsWindowCommand("exec"),"window bridge has a fixed command allowlist");
      Check(DesktopPolicy.ShortcutCommand(112,false,false,false)=="help","F1 opens Lumyn support");
      Check(DesktopPolicy.ShortcutCommand(37,true,false,false)=="back" && DesktopPolicy.ShortcutCommand(39,true,false,false)=="forward","Alt arrows navigate history");
      Check(DesktopPolicy.ShortcutCommand(82,false,true,false)=="reload" && DesktopPolicy.ShortcutCommand(116,false,false,false)=="reload","Ctrl R and F5 reload");
      Check(DesktopPolicy.ShortcutCommand(37,false,false,false)==null && DesktopPolicy.ShortcutCommand(82,false,false,false)==null && DesktopPolicy.ShortcutCommand(37,true,true,false)==null,"ordinary editing keys and unrelated modifiers stay untouched");
      Check(NativeFrame.EdgeHit(new Point(2,2),new Size(1280,900),6)==13,"top left resize corner");
      Check(NativeFrame.EdgeHit(new Point(1278,898),new Size(1280,900),6)==17,"bottom right resize corner");
      Check(NativeFrame.EdgeHit(new Point(640,40),new Size(1280,900),6)==1,"header controls remain client content");
      Check(DesktopPolicy.Completion("/auth/callback?code=12345678-1234-1234-1234-123456789012&state=" + state,state).StartsWith(DesktopPolicy.Origin + "/auth/desktop#"),"valid callback must return a fragment URL");
      Check(DesktopPolicy.Completion("/auth/callback?code=12345678-1234-1234-1234-123456789012&state=wrong",state) == null,"foreign state must fail");
      string completion = null;
      using (var loopback = new OAuthLoopback(state,value => completion = value)) {
        loopback.Begin();
        using (var client = new WebClient()) {
          var request = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + loopback.Port + "/auth/callback?code=12345678-1234-1234-1234-123456789012&state=" + state);
          request.AllowAutoRedirect=false;
          using(var response=(HttpWebResponse)request.GetResponse()) Check(response.StatusCode==HttpStatusCode.SeeOther && response.Headers["Location"]==DesktopPolicy.Origin+"/auth/complete","browser finishes on public branded HTTPS page without tokens");
          Check(completion != null,"loopback must deliver the code once");
          bool rejected = false; try { client.DownloadString("http://127.0.0.1:" + loopback.Port + "/auth/callback?code=12345678-1234-1234-1234-123456789012&state=" + state); } catch (WebException) { rejected = true; }
          Check(rejected,"callback replay must fail");
        }
      }
      using(var preview = new Bitmap(1100,64)) using(var graphics = Graphics.FromImage(preview)) {
        GlassHeader.PaintSurface(graphics,preview.Width,preview.Height,false);
        string[] glyphs={"back","reload","min","max","close"}; int[] positions={146,188,960,1002,1044};
        for(int i=0;i<glyphs.Length;i++) using(var button = new GlassButton(glyphs[i],glyphs[i],()=>{})) using(var image = new Bitmap(36,36)) {
          button.Size=new Size(36,36); button.DrawToBitmap(image,new Rectangle(0,0,36,36)); graphics.DrawImageUnscaled(image,positions[i],14);
        }
        preview.Save(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"chrome-preview.png"),System.Drawing.Imaging.ImageFormat.Png);
      }
      Console.WriteLine("Desktop policy, frame and real loopback callback tests passed.");
    }
  }
}
