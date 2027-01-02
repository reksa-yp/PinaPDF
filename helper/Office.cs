// Word, Excel, dan PowerPoint ke PDF memakai Microsoft Office yang terpasang. Makro dimatikan, file dibuka hanya-baca.
using System;
using System.IO;
using System.Reflection;
using System.Threading;

static class Office
{
    static object Get(object o, string name, params object[] a) { return o.GetType().InvokeMember(name, BindingFlags.GetProperty, null, o, a); }
    static void Set(object o, string name, object v) { o.GetType().InvokeMember(name, BindingFlags.SetProperty, null, o, new object[] { v }); }
    static object Call(object o, string name, params object[] a) { return o.GetType().InvokeMember(name, BindingFlags.InvokeMethod, null, o, a); }

    // 0 berhasil, 1 gagal, 3 Office tidak terpasang
    public static int ToPdf(string from, string to)
    {
        int code = 1;
        var t = new Thread(delegate() { try { code = Work(from, to); } catch (Exception) { code = 1; } });
        t.SetApartmentState(ApartmentState.STA);
        t.Start();
        t.Join();
        return code == 0 && !File.Exists(to) ? 1 : code;
    }

    static int Work(string from, string to)
    {
        string ext = Path.GetExtension(from).ToLowerInvariant();
        bool excel = ext == ".xls" || ext == ".xlsx" || ext == ".ods", slides = ext == ".ppt" || ext == ".pptx" || ext == ".odp";
        Type type = Type.GetTypeFromProgID(excel ? "Excel.Application" : slides ? "PowerPoint.Application" : "Word.Application");
        if (type == null) return 3;
        object app = Activator.CreateInstance(type), doc = null;
        try
        {
            try { Set(app, "AutomationSecurity", 3); } catch (Exception) { }
            if (slides)
            {
                doc = Call(Get(app, "Presentations"), "Open", from, -1, 0, 0);
                Call(doc, "SaveAs", to, 32);
                Call(doc, "Close");
            }
            else if (excel)
            {
                Set(app, "DisplayAlerts", false);
                doc = Call(Get(app, "Workbooks"), "Open", from, 0, true);
                Call(doc, "ExportAsFixedFormat", 0, to);
                Call(doc, "Close", false);
            }
            else
            {
                Set(app, "DisplayAlerts", 0);
                doc = Call(Get(app, "Documents"), "Open", from, false, true, false);
                Call(doc, "ExportAsFixedFormat", to, 17);
                Call(doc, "Close", 0);
            }
            return 0;
        }
        finally { try { Call(app, "Quit"); } catch (Exception) { } }
    }
}
