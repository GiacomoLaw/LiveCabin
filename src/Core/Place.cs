using System;
using System.IO;

namespace LiveCabin.Core
{
    // Putting the program in a folder and taking it out again. There is one file of it, LiveCabin.exe, so installing is a copy.
    public static class Place
    {
        public const string Exe = "LiveCabin.exe", Name = "Live Cabin";

        // The folder as it will be used, or an InvalidDataException that says what is wrong with it
        public static string Check(string folder)
        {
            folder = (folder ?? "").Trim().Trim('"');
            if (folder == "") throw new InvalidDataException("Choose a folder to install it in");
            try
            {
                if (!Path.IsPathRooted(folder) || folder.StartsWith("\\", StringComparison.Ordinal)) throw new InvalidDataException("That has to be a whole path, such as C:\\Games\\Live Cabin");
                // (a colon only after the drive's letter)
                if (folder.IndexOfAny(new[] { '*', '?', '"', '<', '>', '|' }) >= 0 || folder.LastIndexOf(':') > 1) throw new InvalidDataException("Windows cannot have a folder of that name");
                folder = Path.GetFullPath(folder);
            }
            catch (Exception e) when (e is ArgumentException || e is NotSupportedException || e is PathTooLongException) { throw new InvalidDataException("Windows cannot have a folder of that name"); }
            if (string.Equals(Path.GetPathRoot(folder), folder, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Choose a folder on that drive, rather than the drive itself");
            if (File.Exists(folder)) throw new InvalidDataException("That is a file. Choose a folder");
            return folder.TrimEnd(Path.DirectorySeparatorChar);
        }

        // A folder that was picked, with one of the program's own inside it unless it is that already or has nothing in it
        public static string Within(string picked)
        {
            if (string.Equals(Path.GetFileName(picked.TrimEnd('\\', '/')), Name, StringComparison.OrdinalIgnoreCase) || File.Exists(Path.Combine(picked, Exe))) return picked;
            return Path.Combine(picked, Name);
        }

        // Whether this user may write there, by trying it
        public static bool CanWrite(string folder)
        {
            try
            {
                Directory.CreateDirectory(folder);
                var f = Path.Combine(folder, "livecabin-" + Guid.NewGuid().ToString("N") + ".tmp");
                using (new FileStream(f, FileMode.CreateNew, FileAccess.Write, FileShare.None, 1, FileOptions.DeleteOnClose)) { }
                return true;
            }
            catch (Exception e) when (e is UnauthorizedAccessException || e is IOException || e is System.Security.SecurityException) { return false; }
        }

        // from into the folder. The one there may be running: Windows lets that be renamed, though not replaced
        public static void Put(string from, string folder)
        {
            string to = Path.Combine(folder, Exe), fresh = to + ".new", old = to + ".old";
            if (string.Equals(Path.GetFullPath(from), Path.GetFullPath(to), StringComparison.OrdinalIgnoreCase)) return;
            Directory.CreateDirectory(folder);
            // (written anew rather than copied, so that a mark of having been downloaded stays with the download)
            File.WriteAllBytes(fresh, File.ReadAllBytes(from));
            Swap(fresh, to, old);
        }

        public static void Swap(string fresh, string to, string old)
        {
            bool had = File.Exists(to);
            if (had) { File.Delete(old); File.Move(to, old); }
            try { File.Move(fresh, to); }
            catch (Exception)
            {
                if (had) File.Move(old, to);
                throw;
            }
        }

        // Only what is the program's own goes, and the folder too if that leaves it empty
        public static bool Remove(string folder)
        {
            bool gone = true;
            foreach (var x in new[] { Exe, Exe + ".old", Exe + ".new" })
                try { File.Delete(Path.Combine(folder, x)); } catch (Exception) { gone = false; }
            try { if (gone && Directory.Exists(folder) && Directory.GetFileSystemEntries(folder).Length == 0) Directory.Delete(folder); } catch (Exception) { }
            return gone;
        }
    }
}
