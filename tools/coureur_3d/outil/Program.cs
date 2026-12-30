using CUE4Parse.Encryption.Aes; using CUE4Parse.UE4.Assets.Exports.SkeletalMesh; using CUE4Parse.UE4.Assets.Exports.Animation;
using CUE4Parse_Conversion; using CUE4Parse_Conversion.Meshes; using CUE4Parse_Conversion.Animations; using CUE4Parse.FileProvider; using CUE4Parse.MappingsProvider;
using CUE4Parse.UE4.Objects.Core.Misc; using CUE4Parse.UE4.Objects.Core.Math; using CUE4Parse.UE4.Versions; using Newtonsoft.Json.Linq; using Newtonsoft.Json; using System.Runtime.InteropServices;
// Coureur <config> <usmap> <natives.dll> <sortie> [anim:chemin | mesh:chemin | liste:fichier]…
var conf = JObject.Parse(File.ReadAllText(args[0])); var sortie = args[3]; Directory.CreateDirectory(sortie);
NativeLibrary.SetDllImportResolver(typeof(UAnimSequence).Assembly, (n, a, p) => n.StartsWith("CUE4Parse-Natives") ? NativeLibrary.Load(args[2]) : IntPtr.Zero);
var prov = new DefaultFileProvider(@"D:\SteamLibrary\steamapps\common\DuneAwakening\DuneSandbox\Content\Paks", SearchOption.AllDirectories, false, new VersionContainer(EGame.GAME_DuneAwakening));
prov.Initialize(); var aes = conf["aes"]?.ToString(); if (!string.IsNullOrWhiteSpace(aes)) prov.SubmitKey(new FGuid(), new FAesKey(aes)); prov.Mount(); prov.MappingsContainer = new FileUsmapTypeMappingsProvider(args[1]);
Console.WriteLine(prov.Files.Count + " fichiers");
float[] Q(FQuat q) => new[] { q.X, q.Y, q.Z, q.W }; float[] V(FVector v) => new[] { v.X, v.Y, v.Z };
foreach (var x in args.Skip(4)) { var k = x[..x.IndexOf(':')]; var c = x[(x.IndexOf(':') + 1)..];
  try {
    if (k == "liste") { File.WriteAllLines(c, prov.Files.Keys.OrderBy(z => z)); continue; }
    if (!prov.TryLoadPackageObject("DuneSandbox/Content/" + (c.StartsWith("DLC") ? c : "Dune/" + c), out var o)) { Console.WriteLine("ABSENT " + c); continue; }
    if (o is USkeletalMesh sk) {
      var e = new MeshExporter(sk, new ExporterOptions { MeshFormat = EMeshFormat.Gltf2, ExportMaterials = false, LodFormat = ELodFormat.AllLods });
      e.TryWriteToDir(new DirectoryInfo(sortie), out _, out var f); var rs = sk.ReferenceSkeleton;
      File.WriteAllText(Path.Combine(sortie, o.Name + ".os.json"), JsonConvert.SerializeObject(new { noms = rs.FinalRefBoneInfo.Select(b => b.Name.Text), par = rs.FinalRefBoneInfo.Select(b => b.ParentIndex), q = rs.FinalRefBonePose.Select(t => Q(t.Rotation)), p = rs.FinalRefBonePose.Select(t => V(t.Translation)), mats = sk.Materials.Select(m => m?.Load()?.GetPathName()) }));
      Console.WriteLine($"MESH {o.Name} os {rs.FinalRefBoneInfo.Length} {f} squel {sk.Skeleton?.Name}");
    } else if (o is UAnimSequence an) {
      var sq = an.Skeleton.Load<USkeleton>()!; var set = sq.ConvertAnims(an); var s = set.Sequences[0]; var rs = sq.ReferenceSkeleton;
      File.WriteAllText(Path.Combine(sortie, o.Name + ".anim.json"), JsonConvert.SerializeObject(new { n = s.NumFrames, fps = s.FramesPerSecond, duree = s.AnimEndTime, add = s.IsAdditive, noms = rs.FinalRefBoneInfo.Select(b => b.Name.Text), par = rs.FinalRefBoneInfo.Select(b => b.ParentIndex), rq = rs.FinalRefBonePose.Select(t => Q(t.Rotation)), rp = rs.FinalRefBonePose.Select(t => V(t.Translation)), q = s.Tracks.Select(t => t.KeyQuat.Select(Q)), p = s.Tracks.Select(t => t.KeyPos.Select(V)) }));
      Console.WriteLine($"ANIM {o.Name} {s.NumFrames} img {s.FramesPerSecond:F1}/s {s.AnimEndTime:F2}s add {s.IsAdditive} os {rs.FinalRefBoneInfo.Length} squel {sq.Name} clés {s.Tracks.Max(t => t.KeyQuat.Length)}");
    } else Console.WriteLine("? " + o.GetType().Name + " " + c);
  } catch (Exception e) { Console.WriteLine("ERREUR " + c + " " + e.Message.Split('\n')[0]); } }
