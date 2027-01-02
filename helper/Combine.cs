// Menu klik kanan Windows menjalankan satu proses untuk SETIAP file yang dipilih.
// Program kecil ini mengumpulkan semuanya, lalu membuka PinaPDF satu kali saja.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;

[assembly: AssemblyTitle("PinaPDF Combine")]
[assembly: AssemblyProduct("PinaPDF")]

static class Combine
{
    const int QuietMs = 600; // dianggap selesai bila tidak ada file baru selama ini

    static string mode = "";

    // PinaPDF-Combine.exe file          -> Gabung file
    // PinaPDF-Combine.exe --compress file -> Kompres PDF
    static int Main(string[] args)
    {
        if (args.Length > 0) switch (args[0])
        {
            case "--print-info": case "--print-props": case "--print": return args.Length > 1 ? Print.Safe(args) : 1;
            case "--office": return args.Length > 2 ? Office.ToPdf(args[1], args[2]) : 1;
            case "--watch": return args.Length > 1 ? Printer.Watch(args[1]) : 1;
            case "--printer-on": return args.Length > 1 ? Printer.On(args[1]) : 1;
            case "--printer-off": return Printer.Off();
            case "--printer-admin": return args.Length > 2 ? Printer.Admin(args[1], args[2]) : 1;
        }
        if (args.Length > 0 && args[0] == "--compress")
        {
            mode = "--compress ";
            args = new List<string>(args).GetRange(1, args.Length - 1).ToArray();
        }
        string queue = Path.Combine(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PinaPDF"), mode == "" ? "queue" : "queue-compress");
        Directory.CreateDirectory(queue);
        if (args.Length > 0)
        {
            string tmp = Path.Combine(queue, Guid.NewGuid().ToString("N"));
            File.WriteAllLines(tmp + ".tmp", args, new UTF8Encoding(false));
            File.Move(tmp + ".tmp", tmp + ".item");
        }
        // Yang pertama mendapat mutex menjadi pengumpul. Setelah selesai, antrean dicek lagi
        // supaya file yang datang tepat saat mutex dilepas tidak tertinggal.
        using (var mutex = new Mutex(false, mode == "" ? @"Local\PinaPDF-Combine" : @"Local\PinaPDF-Compress"))
        {
            while (Directory.GetFiles(queue, "*.item").Length > 0)
            {
                bool mine;
                try { mine = mutex.WaitOne(0); } catch (AbandonedMutexException) { mine = true; }
                if (!mine) return 0;
                try { Collect(queue); } finally { mutex.ReleaseMutex(); }
            }
        }
        return 0;
    }

    static void Collect(string queue)
    {
        int seen = -1;
        for (;;)
        {
            int now = Directory.GetFiles(queue, "*.item").Length;
            if (now == seen) break;
            seen = now;
            Thread.Sleep(QuietMs);
        }
        var files = new List<string>();
        foreach (string item in Directory.GetFiles(queue, "*.item"))
        {
            bool stale = DateTime.UtcNow - File.GetLastWriteTimeUtc(item) > TimeSpan.FromMinutes(2);
            if (!stale) files.AddRange(File.ReadAllLines(item, Encoding.UTF8));
            File.Delete(item);
        }
        if (files.Count == 0) return;
        string list = Path.Combine(queue, "pinapdf-" + Guid.NewGuid().ToString("N") + ".list");
        File.WriteAllLines(list, files.ToArray(), new UTF8Encoding(false));
        string exe = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "PinaPDF.exe");
        Process.Start(new ProcessStartInfo(exe, mode + "--list \"" + list + "\"") { UseShellExecute = false });
    }
}
