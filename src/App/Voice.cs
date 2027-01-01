using System;
using System.Collections.Generic;

namespace LiveCabin
{
    // Reads the announcements aloud with the voices that Windows has: a woman's or a man's for the crew, whichever is in charge, and another for the flight deck
    sealed class Voice : IDisposable
    {
        dynamic sp; bool tried; readonly Dictionary<string, object> voices = new Dictionary<string, object>();
        void Start()
        {
            if (tried) return; tried = true;
            try
            {
                sp = Activator.CreateInstance(Type.GetTypeFromProgID("SAPI.SpVoice")); var all = new List<dynamic>();
                // (the newer voices of Windows are kept in a place of their own)
                foreach (var id in new[] { @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices", @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Voices" })
                    try { dynamic c = Activator.CreateInstance(Type.GetTypeFromProgID("SAPI.SpObjectTokenCategory")); c.SetId(id, false); foreach (dynamic t in c.EnumerateTokens("", "")) all.Add(t); } catch (Exception) { }
                object Best(string gender, object not) { object best = null; int top = -1; foreach (var t in all) { string l = "", g = ""; try { l = t.GetAttribute("Language"); g = t.GetAttribute("Gender"); } catch (Exception) { continue; } int s = (l.StartsWith("809") ? 4 : l.EndsWith("09") ? 2 : 0) + (string.Equals(g, gender, StringComparison.OrdinalIgnoreCase) ? 3 : 0) - (ReferenceEquals(t, not) ? 1 : 0); if (s > top) { top = s; best = t; } } return best; }
                voices["her"] = Best("Female", null); voices["him"] = Best("Male", null); voices["deck"] = Best("Male", voices["him"]);
            }
            catch (Exception) { sp = null; }
        }
        public void Say(string words, string who, double loud)
        {
            Start(); if (sp == null) return;
            try { if (voices.TryGetValue(who, out var v) && v != null) { try { sp.Voice = (dynamic)v; } catch (Exception) { } } sp.Volume = (int)(loud * 100); sp.Speak(words, 1 | 16); } catch (Exception) { }
        }
        public void Hush() { try { if (sp != null) sp.Speak("", 1 | 2); } catch (Exception) { } }
        public void Dispose() => Hush();
    }
}
