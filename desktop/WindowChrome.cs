using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Lumyn {
  public sealed class CaptionLabel : Label {
    protected override void WndProc(ref Message message) {
      if (message.Msg == 0x84) { message.Result = new IntPtr(-1); return; }
      base.WndProc(ref message);
    }
  }
  public sealed class GlassButton : Button {
    readonly string glyph;
    readonly Timer animation = new Timer { Interval = 16 };
    bool hovered;
    bool pressed;
    float glow;
    public bool Restored;
    public GlassButton(string symbol, string label, Action action) {
      glyph = symbol; AccessibleName = label; AccessibleRole = AccessibleRole.PushButton;
      Text = ""; FlatStyle = FlatStyle.Flat; FlatAppearance.BorderSize = 0;
      BackColor = Color.Transparent; ForeColor = Color.White; Cursor = Cursors.Hand;
      SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.SupportsTransparentBackColor, true);
      Click += (sender,args) => action();
      MouseEnter += (sender,args) => { hovered = true; Animate(); };
      MouseLeave += (sender,args) => { hovered = false; pressed = false; Animate(); };
      MouseDown += (sender,args) => { pressed = true; Invalidate(); };
      MouseUp += (sender,args) => { pressed = false; Invalidate(); };
      animation.Tick += (sender,args) => {
        float target = hovered ? 1 : 0; glow += (target - glow) * 0.25f;
        if (Math.Abs(target - glow) < 0.02f) { glow = target; animation.Stop(); }
        Invalidate();
      };
    }
    void Animate() { if (SystemInformation.IsMenuAnimationEnabled && !SystemInformation.HighContrast) animation.Start(); else { glow = hovered ? 1 : 0; Invalidate(); } }
    protected override void OnPaint(PaintEventArgs e) {
      var g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias;
      var area = new RectangleF(1,1,Width-3,Height-3);
      using (var shape = GlassHeader.Round(area,12)) {
        if (SystemInformation.HighContrast) {
          using (var fill = new SolidBrush(hovered ? SystemColors.Highlight : SystemColors.Control)) g.FillPath(fill,shape);
        } else {
          Color tint = glyph == "close" ? Color.FromArgb((int)(glow * 150) + (pressed ? 40 : 0),175,47,66) : Color.FromArgb(12 + (int)(glow * 35) + (pressed ? 18 : 0),255,255,255);
          using (var fill = new SolidBrush(tint)) g.FillPath(fill,shape);
          using (var edge = new Pen(Color.FromArgb(18 + (int)(glow * 28),255,255,255))) g.DrawPath(edge,shape);
        }
        if (Focused && ShowFocusCues) using (var focus = new Pen(SystemInformation.HighContrast ? SystemColors.HighlightText : Color.FromArgb(170,200,217,255))) g.DrawPath(focus,shape);
      }
      float x = Width/2f, y = Height/2f + (pressed ? 1 : 0);
      using (var pen = new Pen(SystemInformation.HighContrast ? SystemColors.ControlText : Color.FromArgb(235,238,244),1.4f)) {
        pen.StartCap = LineCap.Round; pen.EndCap = LineCap.Round; pen.LineJoin = LineJoin.Round;
        if (glyph == "min") g.DrawLine(pen,x-5,y+2,x+5,y+2);
        else if (glyph == "max") {
          if (Restored) { g.DrawLines(pen,new PointF[]{new PointF(x-3,y-5),new PointF(x+5,y-5),new PointF(x+5,y+3)}); g.DrawRectangle(pen,x-5,y-3,8,8); }
          else g.DrawRectangle(pen,x-5,y-5,10,10);
        } else if (glyph == "close") { g.DrawLine(pen,x-4,y-4,x+4,y+4); g.DrawLine(pen,x+4,y-4,x-4,y+4); }
        else if (glyph == "back") { g.DrawLine(pen,x+5,y,x-5,y); g.DrawLines(pen,new PointF[]{new PointF(x-1,y-4),new PointF(x-5,y),new PointF(x-1,y+4)}); }
        else { g.DrawArc(pen,x-5,y-5,10,10,45,290); g.DrawLines(pen,new PointF[]{new PointF(x+2,y-5),new PointF(x+5,y-5),new PointF(x+5,y-8)}); }
      }
    }
    protected override void Dispose(bool disposing) { if (disposing) animation.Dispose(); base.Dispose(disposing); }
  }

  public sealed class GlassHeader : Panel {
    readonly Form window;
    readonly Label status;
    readonly GlassButton back, reload, minimize, maximize, close;
    readonly ToolTip tips = new ToolTip { InitialDelay = 450, ReshowDelay = 450, AutoPopDelay = 6000, ShowAlways = true };
    public GlassHeader(Form owner, Label text, Action goBack, Action refresh) {
      window = owner; status = text; Height = 64; Dock = DockStyle.Top;
      SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
      back = Add("back","Назад",goBack); reload = Add("reload","Оновити",refresh);
      minimize = Add("min","Згорнути",() => window.WindowState = FormWindowState.Minimized);
      maximize = Add("max","Розгорнути",ToggleMaximize); close = Add("close","Закрити",() => window.Close());
      status.BackColor = Color.Transparent; status.ForeColor = Color.FromArgb(145,151,166);
      status.AutoSize = false; status.TextAlign = ContentAlignment.MiddleLeft; status.AutoEllipsis = true;
      status.Font = new Font("Segoe UI",8.5f); Controls.Add(status);
      window.Resize += UpdateWindowState; window.Activated += Repaint; window.Deactivate += Repaint;
    }
    GlassButton Add(string glyph, string label, Action action) {
      var button = new GlassButton(glyph,label,action); Controls.Add(button); tips.SetToolTip(button,label); return button;
    }
    void Repaint(object sender, EventArgs args) { Invalidate(true); }
    void UpdateWindowState(object sender, EventArgs args) {
      maximize.Restored = window.WindowState == FormWindowState.Maximized;
      maximize.AccessibleName = maximize.Restored ? "Відновити розмір" : "Розгорнути";
      tips.SetToolTip(maximize,maximize.AccessibleName); maximize.Invalidate();
    }
    void ToggleMaximize() { window.WindowState = window.WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized; }
    protected override void WndProc(ref Message message) {
      if (message.Msg == 0x84) { message.Result = new IntPtr(-1); return; }
      base.WndProc(ref message);
    }
    protected override void OnLayout(LayoutEventArgs e) {
      base.OnLayout(e); if (close == null) return;
      float scale = Height/64f; int size = (int)(36*scale), gap = (int)(6*scale), top = (Height-size)/2, right = Width-(int)(14*scale);
      foreach (var button in new GlassButton[]{close,maximize,minimize}) { right -= size; button.SetBounds(right,top,size,size); right -= gap; }
      back.SetBounds((int)(146*scale),top,size,size); reload.SetBounds(back.Right+gap,top,size,size);
      status.SetBounds(reload.Right+(int)(14*scale),0,Math.Max(0,right-reload.Right-(int)(28*scale)),Height);
    }
    public static GraphicsPath Round(RectangleF box, float radius) {
      var path = new GraphicsPath(); float d = radius*2;
      path.AddArc(box.X,box.Y,d,d,180,90); path.AddArc(box.Right-d,box.Y,d,d,270,90);
      path.AddArc(box.Right-d,box.Bottom-d,d,d,0,90); path.AddArc(box.X,box.Bottom-d,d,d,90,90); path.CloseFigure(); return path;
    }
    public static void PaintSurface(Graphics g, int width, int height, bool highContrast) {
      g.SmoothingMode = SmoothingMode.AntiAlias;
      var bounds = new Rectangle(0,0,width,height);
      if (highContrast) g.Clear(SystemColors.Control);
      else {
        using (var fill = new LinearGradientBrush(bounds,Color.FromArgb(32,35,43),Color.FromArgb(14,16,21),100f)) g.FillRectangle(fill,bounds);
        using (var glow = new GraphicsPath()) {
          glow.AddEllipse(-60,-height*2,Math.Max(320,width*0.65f),height*4);
          using (var light = new PathGradientBrush(glow)) { light.CenterColor = Color.FromArgb(33,175,189,228); light.SurroundColors = new Color[]{Color.Transparent}; g.FillPath(light,glow); }
        }
        using (var top = new Pen(Color.FromArgb(33,255,255,255))) g.DrawLine(top,1,0,width-2,0);
        using (var bottom = new Pen(Color.FromArgb(35,198,206,230))) g.DrawLine(bottom,0,height-1,width,height-1);
      }
      float s = height/64f;
      var saved = g.Save(); g.TranslateTransform(22*s,20*s); g.ScaleTransform(s,s);
      using (var mark = new GraphicsPath()) {
        mark.StartFigure(); mark.AddBezier(12,1.25f,13.03f,7.7f,16.1f,10.93f,22.25f,12);
        mark.AddBezier(22.25f,12,16.1f,13.07f,13.03f,16.3f,12,22.75f);
        mark.AddBezier(12,22.75f,10.97f,16.3f,7.9f,13.07f,1.75f,12);
        mark.AddBezier(1.75f,12,7.9f,10.93f,10.97f,7.7f,12,1.25f); mark.CloseFigure();
        using (var white = new SolidBrush(highContrast ? SystemColors.ControlText : Color.FromArgb(245,246,250))) g.FillPath(white,mark);
      }
      g.Restore(saved);
      using (var font = new Font("Segoe UI",13f*s,FontStyle.Bold)) using (var text = new SolidBrush(highContrast ? SystemColors.ControlText : Color.FromArgb(243,244,249))) g.DrawString("Lumyn",font,text,53*s,19*s);
      using (var line = new Pen(highContrast ? SystemColors.ControlDark : Color.FromArgb(34,255,255,255))) g.DrawLine(line,132*s,24*s,132*s,40*s);
    }
    protected override void OnPaintBackground(PaintEventArgs e) { PaintSurface(e.Graphics,Width,Height,SystemInformation.HighContrast); }
    protected override void Dispose(bool disposing) {
      if (disposing) { tips.Dispose(); window.Resize -= UpdateWindowState; window.Activated -= Repaint; window.Deactivate -= Repaint; }
      base.Dispose(disposing);
    }
  }

  public static class NativeFrame {
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr handle, int attribute, ref int value, int size);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
    [DllImport("user32.dll", CharSet=CharSet.Auto)] static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
    [StructLayout(LayoutKind.Sequential)] struct NativePoint { public int X,Y; }
    [StructLayout(LayoutKind.Sequential)] struct NativeRect { public int Left,Top,Right,Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct MinMaxInfo { public NativePoint Reserved,MaxSize,MaxPosition,MinTrackSize,MaxTrackSize; }
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Auto)] struct MonitorInfo { public int Size; public NativeRect Monitor,Work; public uint Flags; }
    public static void Apply(Form form) {
      try { int dark = 1, corners = 2; DwmSetWindowAttribute(form.Handle,20,ref dark,4); DwmSetWindowAttribute(form.Handle,33,ref corners,4); } catch (DllNotFoundException) { }
    }
    public static void FitMonitor(ref Message message, Form form) {
      var info = new MonitorInfo(); info.Size = Marshal.SizeOf(info);
      if (!GetMonitorInfo(MonitorFromWindow(form.Handle,2),ref info)) return;
      var limits = (MinMaxInfo)Marshal.PtrToStructure(message.LParam,typeof(MinMaxInfo));
      limits.MaxPosition.X = info.Work.Left-info.Monitor.Left; limits.MaxPosition.Y = info.Work.Top-info.Monitor.Top;
      limits.MaxSize.X = info.Work.Right-info.Work.Left; limits.MaxSize.Y = info.Work.Bottom-info.Work.Top;
      Marshal.StructureToPtr(limits,message.LParam,false);
    }
    public static void CalculateClient(ref Message message, Form form) {
      if (!IsZoomed(form.Handle)) return;
      var info = new MonitorInfo(); info.Size = Marshal.SizeOf(info);
      if (!GetMonitorInfo(MonitorFromWindow(form.Handle,2),ref info)) return;
      Marshal.StructureToPtr(info.Work,message.LParam,false);
    }
    public static int EdgeHit(Point point, Size size, int edge) {
      bool left = point.X < edge, right = point.X >= size.Width-edge, top = point.Y < edge, bottom = point.Y >= size.Height-edge;
      if (top) return left ? 13 : right ? 14 : 12;
      if (bottom) return left ? 16 : right ? 17 : 15;
      return left ? 10 : right ? 11 : 1;
    }
  }
}
