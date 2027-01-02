// Printer "PinaPDF": memakai driver "Microsoft Print To PDF" bawaan Windows 10 dan 11, dengan port berupa satu file di folder pengguna.
// Penjaga kecil (--watch) memindahkan hasil cetak dari file itu, lalu membukanya di PinaPDF.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Threading;
using Microsoft.Win32;

static class Printer
{
    const string Run = @"Software\Microsoft\Windows\CurrentVersion\Run", Key = @"Software\PinaPDF", Value = "PinaPDF Printer";
    static string Home { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PinaPDF"); } }
    static string Port { get { return Path.Combine(Path.Combine(Home, "printer"), "PinaPDF.pdf"); } }
    static string Copy { get { return Path.Combine(Home, "PinaPDF-Printer.exe"); } }
    static string Me { get { return Process.GetCurrentProcess().MainModule.FileName; } }

    // 0 berhasil, 1 gagal, 2 izin admin ditolak
    public static int On(string app)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Port));
        int code = Elevated("--printer-admin on \"" + Port + "\"");
        if (code != 0) return code;
        StopWatcher();
        File.Copy(Me, Copy, true); // salinan, supaya file di folder aplikasi tidak terkunci saat update
        if (File.Exists(Me + ".config")) File.Copy(Me + ".config", Copy + ".config", true);
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Run)) k.SetValue(Value, "\"" + Copy + "\" --watch \"" + app + "\"");
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Key)) k.SetValue("Printer", "1");
        Process.Start(new ProcessStartInfo(Copy, "--watch \"" + app + "\"") { UseShellExecute = false });
        return 0;
    }

    public static int Off()
    {
        int code = Elevated("--printer-admin off \"" + Port + "\"");
        if (code != 0) return code;
        StopWatcher();
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Run)) k.DeleteValue(Value, false);
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Key)) k.DeleteValue("Printer", false);
        return 0;
    }

    static int Elevated(string args)
    {
        try
        {
            using (Process p = Process.Start(new ProcessStartInfo(Me, args) { UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden }))
            {
                p.WaitForExit();
                return p.ExitCode == 0 ? 0 : 1;
            }
        }
        catch (Win32Exception) { return 2; }
    }

    // Dijalankan dengan hak admin
    public static int Admin(string action, string port)
    {
        string q = "'" + port.Replace("'", "''") + "'", log = "'" + Path.Combine(Path.GetDirectoryName(port), "gagal.txt").Replace("'", "''") + "'", remove = "Get-Printer -Name PinaPDF -ErrorAction SilentlyContinue | Remove-Printer; ";
        string script = "$ErrorActionPreference='Stop'; try { " + remove + (action == "on"
            ? "$d='Microsoft Print To PDF'; if (-not (Get-PrinterDriver -Name $d -ErrorAction SilentlyContinue)) { try { Add-PrinterDriver -Name $d } catch { Enable-WindowsOptionalFeature -Online -All -NoRestart -FeatureName Printing-PrintToPDFServices-Features | Out-Null } }; "
              + "if (-not (Get-PrinterPort -Name " + q + " -ErrorAction SilentlyContinue)) { Add-PrinterPort -Name " + q + " }; Add-Printer -Name PinaPDF -DriverName $d -PortName " + q
            : "Start-Sleep -Milliseconds 800; Get-PrinterPort -Name " + q + " -ErrorAction SilentlyContinue | Remove-PrinterPort -ErrorAction SilentlyContinue")
            + "; Remove-Item -LiteralPath " + log + " -ErrorAction SilentlyContinue; exit 0 } catch { try { $_.Exception.Message | Out-File -LiteralPath " + log + " -Encoding utf8 } catch { }; exit 1 }";
        using (Process p = Process.Start(new ProcessStartInfo("powershell.exe", "-NoProfile -NonInteractive -Command \"" + script.Replace("\"", "\\\"") + "\"") { UseShellExecute = false, CreateNoWindow = true }))
        {
            p.WaitForExit();
            return p.ExitCode;
        }
    }

    static void StopWatcher()
    {
        foreach (Process p in Process.GetProcessesByName("PinaPDF-Printer"))
            try { if (p.Id != Process.GetCurrentProcess().Id) { p.Kill(); p.WaitForExit(3000); } } catch (Exception) { }
    }

    public static int Watch(string app)
    {
        bool mine;
        using (var mutex = new Mutex(true, @"Local\PinaPDF-Printer", out mine))
        {
            if (!mine) return 0;
            string done = Path.Combine(Home, "printed");
            Directory.CreateDirectory(Path.GetDirectoryName(Port));
            Directory.CreateDirectory(done);
            long last = -1;
            for (;;)
            {
                Thread.Sleep(700);
                try
                {
                    var f = new FileInfo(Port);
                    if (!f.Exists || f.Length == 0) { last = -1; continue; }
                    if (f.Length != last) { last = f.Length; continue; } // tunggu sampai ukurannya tetap
                    using (new FileStream(Port, FileMode.Open, FileAccess.ReadWrite, FileShare.None)) { } // gagal bila masih ditulis
                    string to = Path.Combine(done, "PinaPDF " + DateTime.Now.ToString("yyyy-MM-dd HH.mm.ss") + ".pdf");
                    File.Move(Port, to);
                    last = -1;
                    if (File.Exists(app)) Process.Start(new ProcessStartInfo(app, "--printed \"" + to + "\"") { UseShellExecute = false });
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
                catch (Win32Exception) { }
            }
        }
    }
}
