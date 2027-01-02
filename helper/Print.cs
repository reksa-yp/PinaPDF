// Mencetak lembar yang sudah disiapkan PinaPDF langsung lewat driver printer: kertas dan arah bisa berbeda tiap lembar,
// dan pengaturan dari jendela Properti printer ikut dipakai.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Printing;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

static class Print
{
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool OpenPrinter(string name, out IntPtr printer, IntPtr defaults);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool ClosePrinter(IntPtr printer);
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern int DocumentProperties(IntPtr window, IntPtr printer, string name, IntPtr output, IntPtr input, int mode);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr h);
    [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr h);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalAlloc(uint flags, UIntPtr size);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalFree(IntPtr h);

    static byte[] Read(IntPtr block)
    {
        int size = (ushort)Marshal.ReadInt16(block, 68) + (ushort)Marshal.ReadInt16(block, 70); // dmSize + dmDriverExtra
        byte[] b = new byte[size];
        Marshal.Copy(block, b, 0, size);
        return b;
    }

    static PrinterSettings Open(string name, string saved)
    {
        PrinterSettings ps = new PrinterSettings();
        ps.PrinterName = name;
        if (!ps.IsValid) throw new InvalidPrinterException(ps);
        if (saved != "" && File.Exists(saved))
        {
            byte[] b = File.ReadAllBytes(saved);
            IntPtr h = GlobalAlloc(0x42, new UIntPtr((uint)b.Length));
            Marshal.Copy(b, 0, GlobalLock(h), b.Length);
            GlobalUnlock(h);
            try { ps.SetHdevmode(h); ps.DefaultPageSettings.SetHdevmode(h); ps.PrinterName = name; } finally { GlobalFree(h); }
        }
        return ps;
    }

    static string Num(double n) { return n.ToString("0.##", CultureInfo.InvariantCulture); }
    static string Text(string s)
    {
        StringBuilder o = new StringBuilder("\"");
        foreach (char c in s) if (c == '"' || c == '\\') o.Append('\\').Append(c); else if (c < 32 || c > 126) o.Append("\\u").Append(((int)c).ToString("x4")); else o.Append(c);
        return o.Append('"').ToString();
    }
    static void Say(string s) { using (Stream o = Console.OpenStandardOutput()) { byte[] b = Encoding.ASCII.GetBytes(s); o.Write(b, 0, b.Length); } }

    // Kemampuan printer sebagai JSON. Ukuran dalam 1/100 inci.
    public static int Info(string name, string saved)
    {
        PrinterSettings ps = Open(name, saved);
        PageSettings page = (PageSettings)ps.DefaultPageSettings.Clone();
        bool land = page.Landscape;
        page.Landscape = false;
        RectangleF area = page.PrintableArea;
        List<string> papers = new List<string>();
        foreach (PaperSize p in ps.PaperSizes) if (p.Width > 0 && p.Height > 0) papers.Add("[" + p.RawKind + "," + Text(p.PaperName) + "," + p.Width + "," + p.Height + "]");
        PaperSize now = page.PaperSize;
        Say("{\"papers\":[" + string.Join(",", papers.ToArray()) + "],\"paper\":" + now.RawKind + ",\"land\":" + (land ? "true" : "false")
            + ",\"margins\":[" + Num(area.Left) + "," + Num(area.Top) + "," + Num(Math.Max(0, now.Width - area.Right)) + "," + Num(Math.Max(0, now.Height - area.Bottom)) + "]"
            + ",\"duplex\":" + (ps.CanDuplex ? "true" : "false") + ",\"duplexNow\":" + (int)ps.Duplex + ",\"color\":" + (ps.SupportsColor ? "true" : "false") + ",\"colorNow\":" + (page.Color ? "true" : "false")
            + ",\"copies\":" + ps.Copies + ",\"collate\":" + (ps.Collate ? "true" : "false") + "}");
        return 0;
    }

    // Jendela Properti milik driver. Pilihannya disimpan ke file, lalu dipakai saat mencetak. 2 = dibatalkan
    public static int Props(string name, string saved, string window)
    {
        PrinterSettings ps = Open(name, saved);
        IntPtr printer, h = ps.GetHdevmode(ps.DefaultPageSettings), hwnd = new IntPtr(long.Parse(window, CultureInfo.InvariantCulture));
        if (!OpenPrinter(name, out printer, IntPtr.Zero)) return 1;
        try
        {
            int size = DocumentProperties(hwnd, printer, name, IntPtr.Zero, IntPtr.Zero, 0);
            if (size <= 0) return 1;
            IntPtr o = Marshal.AllocHGlobal(size);
            try
            {
                int r = DocumentProperties(hwnd, printer, name, o, GlobalLock(h), 2 | 4 | 8);
                GlobalUnlock(h);
                if (r != 1) return r == 2 ? 2 : 1;
                File.WriteAllBytes(saved, Read(o));
            }
            finally { Marshal.FreeHGlobal(o); }
        }
        finally { ClosePrinter(printer); GlobalFree(h); }
        return Info(name, saved);
    }

    class Sheet { public string File; public int Kind, Width, Height; public bool Land, Auto; }

    // Tugas ditulis sebagai baris "kunci<tab>nilai"; tiap lembar: sheet<tab>file<tab>jenis kertas<tab>lebar<tab>tinggi<tab>mendatar<tab>pilih baki
    public static int Run(string job)
    {
        Dictionary<string, string> o = new Dictionary<string, string>();
        List<Sheet> sheets = new List<Sheet>();
        foreach (string line in File.ReadAllLines(job, Encoding.UTF8))
        {
            string[] a = line.Split('\t');
            if (a[0] == "sheet")
            {
                Sheet s = new Sheet();
                s.File = a[1]; s.Kind = int.Parse(a[2]); s.Width = int.Parse(a[3]); s.Height = int.Parse(a[4]); s.Land = a[5] == "1"; s.Auto = a[6] == "1";
                sheets.Add(s);
            }
            else if (a.Length > 1) o[a[0]] = a[1];
        }
        if (sheets.Count == 0) return 1;
        PrinterSettings ps = Open(o["printer"], o.ContainsKey("saved") ? o["saved"] : "");
        int copies = Math.Max(1, int.Parse(o["copies"])), repeat = 1;
        bool collate = o["collate"] == "1", gray = o["gray"] == "1";
        if (copies > 1 && copies > ps.MaximumCopies) { repeat = copies; copies = 1; }
        ps.Copies = (short)copies;
        ps.Collate = collate;
        string sides = o["duplex"];
        if (ps.CanDuplex) ps.Duplex = sides == "long" ? Duplex.Vertical : sides == "short" ? Duplex.Horizontal : Duplex.Simplex;
        if (repeat > 1) // printer tidak bisa menyalin sendiri
        {
            List<Sheet> all = new List<Sheet>();
            if (collate) for (int i = 0; i < repeat; i++) all.AddRange(sheets);
            else foreach (Sheet s in sheets) for (int i = 0; i < repeat; i++) all.Add(s);
            sheets = all;
        }
        if (o.ContainsKey("file")) { ps.PrintToFile = true; ps.PrintFileName = o["file"]; }
        using (PrintDocument doc = new PrintDocument())
        {
            int at = 0;
            doc.PrinterSettings = ps;
            doc.DefaultPageSettings = (PageSettings)ps.DefaultPageSettings.Clone();
            doc.DocumentName = o.ContainsKey("name") ? o["name"] : "PinaPDF";
            doc.PrintController = new StandardPrintController(); // tanpa jendela "Mencetak"
            doc.QueryPageSettings += delegate(object sender, QueryPageSettingsEventArgs e)
            {
                Sheet s = sheets[at];
                PaperSize paper = null;
                foreach (PaperSize p in ps.PaperSizes) if (p.RawKind == s.Kind && p.RawKind != 0) { paper = p; break; }
                e.PageSettings.PaperSize = paper ?? new PaperSize("PinaPDF", s.Width, s.Height);
                e.PageSettings.Landscape = s.Land;
                if (gray) e.PageSettings.Color = false;
                if (s.Auto) foreach (PaperSource p in ps.PaperSources) if (p.Kind == PaperSourceKind.FormSource || p.Kind == PaperSourceKind.AutomaticFeed) { e.PageSettings.PaperSource = p; break; }
            };
            doc.PrintPage += delegate(object sender, PrintPageEventArgs e)
            {
                using (Image im = Image.FromFile(sheets[at].File))
                    e.Graphics.DrawImage(im, new RectangleF(-e.PageSettings.HardMarginX, -e.PageSettings.HardMarginY, e.PageBounds.Width, e.PageBounds.Height));
                e.HasMorePages = ++at < sheets.Count;
            };
            doc.Print();
        }
        return 0;
    }

    // Menjalankan perintah, dan menulis sebab kegagalan supaya bisa ditampilkan
    public static int Safe(string[] a)
    {
        try
        {
            switch (a[0])
            {
                case "--print-info": return Info(a[1], a.Length > 2 ? a[2] : "");
                case "--print-props": return Props(a[1], a[2], a[3]);
                default: return Run(a[1]);
            }
        }
        catch (Exception x) { Say("{\"error\":" + Text(x.Message) + "}"); return 1; }
    }
}
