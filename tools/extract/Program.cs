// DuneExtract — exporte en JSON les DataTables dont le site a besoin, sans FModel.
//
// ── Pourquoi ──────────────────────────────────────────────────────────────────────
// Jusqu'ici l'export était manuel : ouvrir FModel, retrouver une dizaine de dossiers,
// cliquer « Save Properties » sur chacun. FModel n'a pas de ligne de commande — mais il
// n'est qu'une interface au-dessus de CUE4Parse, qui est une bibliothèque. Ce programme
// fait donc le même travail, en une commande, et devient appelable par l'orchestrateur.
//
// ── Choix structurant : on écrit DANS l'arborescence d'export de FModel ───────────
// Chaque asset est écrit à <racine>/DuneSandbox/Content/Dune/<chemin>.json, exactement
// là où FModel l'aurait mis, et dans la même forme (un tableau d'objets exportés).
// Conséquence : AUCUN script tools/build_*.js ne change, et update_datamine.js voit des
// dates d'export fraîches sans rien savoir de ce programme. On remplace la main-d'œuvre,
// pas le format.
//
// ── Ce qu'il ne fait pas ──────────────────────────────────────────────────────────
// Il LIT les fichiers du jeu sur disque. Il ne lance rien, n'injecte rien, ne touche à
// aucun processus : il est sans effet sur une partie en cours et sur l'anti-triche.
//
// Usage :
//   DuneExtract --config <fichier.json> [--only <id,id>] [--list] [--dry-run]
//               [--paks <dossier>] [--usmap <f.usmap>] [--mapstructtypes <f.json>]
//               [--out <racine d'export>] [--aes 0x…]
//               [--index <fichier.txt>]   (écrit la liste de TOUS les fichiers montés, puis s'arrête :
//                                          comparer deux index = inventaire exhaustif d'un patch)
using CUE4Parse.Encryption.Aes;
using CUE4Parse.UE4.Assets.Exports.SkeletalMesh;
using CUE4Parse.UE4.Assets.Exports.StaticMesh;
using CUE4Parse_Conversion;
using CUE4Parse_Conversion.Meshes;
using CUE4Parse.FileProvider;
using CUE4Parse.MappingsProvider;
using CUE4Parse.UE4.Objects.Core.Misc;
using CUE4Parse.UE4.Versions;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Serilog;

// DUNE_LOG=debug : journal détaillé de CUE4Parse (exceptions de désérialisation avalées sinon).
var niveauLog = Environment.GetEnvironmentVariable("DUNE_LOG") == "debug" ? Serilog.Events.LogEventLevel.Debug : Serilog.Events.LogEventLevel.Error;
Log.Logger = new LoggerConfiguration().MinimumLevel.Is(niveauLog).WriteTo.Console().CreateLogger();

// ── Arguments ─────────────────────────────────────────────────────────────────────
string? Arg(string nom)
{
    var i = Array.FindIndex(args, a => a == "--" + nom);
    return i >= 0 && i + 1 < args.Length ? args[i + 1] : null;
}
bool Drapeau(string nom) => args.Contains("--" + nom);

var racineOutil = AppContext.BaseDirectory;
var cheminConfig = Arg("config") ?? Chercher("extract.config.json");
if (cheminConfig is null || !File.Exists(cheminConfig))
{
    Console.Error.WriteLine("Configuration introuvable. Passe --config <fichier.json>.");
    return 1;
}

var conf = JObject.Parse(File.ReadAllText(cheminConfig));
var dossierConfig = Path.GetDirectoryName(Path.GetFullPath(cheminConfig))!;

string? Resoudre(string? valeur)
{
    if (string.IsNullOrWhiteSpace(valeur)) return null;
    var v = Environment.ExpandEnvironmentVariables(valeur);
    return Path.IsPathRooted(v) ? v : Path.GetFullPath(Path.Combine(dossierConfig, v));
}

var paks = Arg("paks") ?? Resoudre(conf["paks"]?.ToString());
var usmap = Arg("usmap") ?? Resoudre(conf["usmap"]?.ToString());
var mst = Arg("mapstructtypes") ?? Resoudre(conf["mapstructtypes"]?.ToString());
var sortie = Arg("out") ?? Resoudre(conf["out"]?.ToString());
var aes = Arg("aes") ?? conf["aes"]?.ToString();
var langue = conf["locale"]?.ToString() ?? "fr";
var seulement = (Arg("only") ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries).ToHashSet();

// Les réglages FModel font autorité pour les chemins quand la config ne les donne pas :
// c'est la source déjà utilisée par update_datamine.js, on reste cohérents.
var (fmPaks, fmUsmap) = LireFModel();
paks ??= fmPaks;
usmap ??= fmUsmap;
// Même règle que les outils Node : on prend le .usmap le PLUS RÉCENT du dossier, car
// FModel reste souvent configuré sur un ancien, et exporter avec un usmap périmé donne
// des champs manquants sans erreur.
if (usmap is not null && File.Exists(usmap))
{
    var plusRecent = Directory.EnumerateFiles(Path.GetDirectoryName(usmap)!, "*.usmap")
        .Select(f => new FileInfo(f)).OrderByDescending(f => f.LastWriteTimeUtc).FirstOrDefault();
    if (plusRecent is not null && !string.Equals(plusRecent.FullName, Path.GetFullPath(usmap), StringComparison.OrdinalIgnoreCase))
    {
        Console.WriteLine($"usmap  : {Path.GetFileName(plusRecent.FullName)} (plus récent que celui réglé dans FModel)");
        usmap = plusRecent.FullName;
    }
}

var cibles = (conf["targets"] as JArray ?? new JArray())
    .Select(t => new Cible(
        (t["id"] ?? "?").ToString(),
        (t["path"] ?? "").ToString(),
        (t["mode"] ?? "file").ToString(),
        t["note"]?.ToString(),
        // « ext » : « .umap » pour lire des niveaux (positions des marqueurs de carte, 2026-11-27).
        (t["ext"] ?? ".uasset").ToString()))
    .Where(c => seulement.Count == 0 || seulement.Contains(c.Id))
    .ToList();

if (Drapeau("list"))
{
    Console.WriteLine($"Configuration : {cheminConfig}");
    Console.WriteLine($"Paks   : {paks}\nUsmap  : {usmap}\nTypes  : {mst}\nSortie : {sortie}\n");
    foreach (var c in cibles) Console.WriteLine($"  {c.Id,-18} {c.Mode,-6} {c.Chemin}");
    return 0;
}

foreach (var (nom, v) in new[] { ("paks", paks), ("usmap", usmap), ("out", sortie) })
    if (string.IsNullOrWhiteSpace(v)) { Console.Error.WriteLine($"Chemin manquant : {nom}"); return 1; }
if (!Directory.Exists(paks)) { Console.Error.WriteLine($"Dossier de paks introuvable : {paks}"); return 1; }
if (!File.Exists(usmap)) { Console.Error.WriteLine($"Usmap introuvable : {usmap}"); return 1; }

// ── Montage des paks ──────────────────────────────────────────────────────────────
Console.WriteLine($"paks   : {paks}");
Console.WriteLine($"usmap  : {Path.GetFileName(usmap)}");

var provider = new DefaultFileProvider(paks!, SearchOption.AllDirectories, false,
    new VersionContainer(EGame.GAME_DuneAwakening));
provider.Initialize();
if (!string.IsNullOrWhiteSpace(aes)) provider.SubmitKey(new FGuid(), new FAesKey(aes));
provider.Mount();
provider.MappingsContainer = new FileUsmapTypeMappingsProvider(usmap!);
Console.WriteLine($"         {provider.Files.Count} fichiers montés");

// Inventaire brut : la liste triée des chemins montés. Sert à repérer TOUT ce qu'un patch
// ajoute (cartes, véhicules, capacités…), y compris ce qu'aucune cible ci-dessous ne couvre.
if (Arg("index") is string cheminIndex)
{
    var chemins = provider.Files.Keys.OrderBy(k => k, StringComparer.OrdinalIgnoreCase).ToList();
    File.WriteAllLines(cheminIndex, chemins);
    Console.WriteLine($"index  : {chemins.Count} chemins écrits dans {cheminIndex}");
    return 0;
}

// La table des types de TMap : sans elle, Ingredients/Outcome et les coûts sortent VIDES,
// sans la moindre erreur. C'est le piège qui nous avait fait croire à des données
// « server-side » pendant des semaines.
if (!string.IsNullOrWhiteSpace(mst) && File.Exists(mst))
{
    var table = JObject.Parse(File.ReadAllText(mst!));
    var n = 0;
    foreach (var p in table.Properties())
    {
        string? k = p.Value["Key"]?.Type == JTokenType.Null ? null : p.Value["Key"]?.ToString();
        string? v = p.Value["Value"]?.Type == JTokenType.Null ? null : p.Value["Value"]?.ToString();
        provider.Versions.MapStructTypes[p.Name] = new KeyValuePair<string, string>(k!, v!);
        n++;
    }
    Console.WriteLine($"types  : {n} entrées de MapStructTypes injectées");
}
else Console.WriteLine("types  : ⚠ AUCUNE table de types — les TMap sortiront vides (recettes, coûts…)");

// Localisation : les traductions ne sont PAS dans les StringTable (qui ne portent que
// l'anglais source), elles s'appliquent aux propriétés FText des DataTables via le .locres.
// Sans ce chargement, les descriptions FR du site sortent en anglais.
// Localisation : les cultures « disponibles » viennent normalement d'un .locmeta ou du
// DefaultGame.ini. Dune n'en expose aucun exploitable ici, donc la validation de CUE4Parse
// refuse « fr » alors que le Game.locres français EST bien présent dans les paks.
// On détecte donc les cultures en listant les .locres, puis on force celle demandée.
var culturesVues = provider.Files.Keys
    .Where(k => k.EndsWith(".locres", StringComparison.OrdinalIgnoreCase))
    .Select(k => k.Split('/'))
    .Where(p => p.Length >= 2)
    .Select(p => p[^2])
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .OrderBy(c => c).ToList();

bool langueOk = provider.TryChangeCulture(langue);
if (!langueOk && culturesVues.Contains(langue, StringComparer.OrdinalIgnoreCase))
{
    // La seule chose qui bloque est une liste de cultures restée VIDE : CUE4Parse la
    // remplit depuis un .locmeta ou le DefaultGame.ini, que ce jeu n'expose pas ici.
    // On y verse donc les cultures réellement présentes dans les paks, puis on repasse
    // par l'API publique. On complète la découverte, on ne contourne pas la logique.
    try
    {
        var dict = provider.Internationalization;
        var champ = dict.GetType().GetField("_availableCultures",
            System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        if (champ?.GetValue(dict) is List<string> liste)
        {
            foreach (var c in culturesVues) if (!liste.Contains(c)) liste.Add(c);
            langueOk = provider.TryChangeCulture(langue);
        }
    }
    catch (Exception e) { Console.WriteLine($"langue : découverte manuelle impossible — {e.Message}"); }
}

if (langueOk)
    Console.WriteLine($"langue : {langue} chargée ({provider.Internationalization.Count} entrées)");
else
    Console.WriteLine($"langue : ⚠ « {langue} » indisponible — textes en anglais. Cultures vues : "
        + (culturesVues.Count > 0 ? string.Join(", ", culturesVues.Take(12)) : "aucune"));

// ── Export ────────────────────────────────────────────────────────────────────────
// ── Recherche (--find) : explorer les paks sans rien écrire ───────────────────────
// Sans ça, chercher un asset demande d'ouvrir FModel et de fouiller à la main — ce qui est
// précisément ce qu'on vient de supprimer du reste du pipeline.
// --brut <chemin>[,…] --models <dossier> (2026-12-19, pentashields) : copie telle quelle des
// fichiers montés qui ne sont pas des assets (DefaultGame.ini…). Les réglages C++ du jeu (taille
// maximale d'un pentashield, par exemple) n'existent que là.
var bruts = Arg("brut");
if (bruts is not null)
{
    var dossierBrut = Arg("models") ?? Path.Combine(Directory.GetCurrentDirectory(), "brut");
    Directory.CreateDirectory(dossierBrut);
    foreach (var chemin in bruts.Split(',', StringSplitOptions.RemoveEmptyEntries))
    {
        if (!provider.TrySaveAsset(chemin.Trim(), out var octets)) { Console.WriteLine($"  ✘ {chemin} — introuvable"); continue; }
        var nom = chemin.Trim().Replace('\\', '/'); nom = nom[(nom.LastIndexOf('/') + 1)..];
        File.WriteAllBytes(Path.Combine(dossierBrut, nom), octets);
        Console.WriteLine($"  ✔ {nom} ({octets.Length} octets)");
    }
    return 0;
}

// --textures <chemin moteur>[,…] --models <dossier> : textures décodées en PNG (2026-10-24 :
// recomposer une texture d'aperçu du tank depuis son masque de zones et ses couches).
var textures = Arg("textures");
if (textures is not null)
{
    var dossierTex = Arg("models") ?? Path.Combine(Directory.GetCurrentDirectory(), "textures");
    Directory.CreateDirectory(dossierTex);
    // Le BC7 (masques des véhicules) passe par Detex, bibliothèque native : celle que FModel
    // dépose dans son dossier de données, ou celle livrée avec CUE4Parse-Conversion.
    foreach (var dll in new[] { Arg("detex"), @"J:\Download\Fmodel\Output\.data\Detex.dll",
                                @"J:\Download\dune_extract\CUE4Parse\CUE4Parse-Conversion\Resources\Detex.dll" })
        if (!string.IsNullOrEmpty(dll) && File.Exists(dll)) { CUE4Parse_Conversion.Textures.BC.DetexHelper.Initialize(dll); break; }
    // « @fichier » : une texture par ligne (2026-11-27, les 260 images de l'aperçu Polar Cap
    // dépassaient la longueur maximale d'une ligne de commande Windows).
    var listeTex = textures.StartsWith('@')
        ? File.ReadAllLines(textures[1..]).Select(l => l.Trim()).Where(l => l.Length > 0)
        : textures.Split(',', StringSplitOptions.RemoveEmptyEntries);
    foreach (var chemin in listeTex)
    {
        var sansObjet = chemin.Contains('.') ? chemin[..chemin.LastIndexOf('.')] : chemin;
        var cle = sansObjet.StartsWith("/Game/") ? "DuneSandbox/Content" + sansObjet[5..] : sansObjet;
        var nom = sansObjet[(sansObjet.LastIndexOf('/') + 1)..];
        if (!provider.TryLoadPackageObject(cle, out var obj) || obj is not CUE4Parse.UE4.Assets.Exports.Texture.UTexture tex)
        { Console.WriteLine($"  ✘ {nom} — introuvable ou pas une texture"); continue; }
        var bmp = CUE4Parse_Conversion.Textures.TextureDecoder.Decode(tex);
        if (bmp is null) { Console.WriteLine($"  ✘ {nom} — décodage impossible"); continue; }
        var png = CUE4Parse_Conversion.Textures.TextureEncoder.Encode(bmp, CUE4Parse_Conversion.Textures.ETextureFormat.Png, false, out var ext);
        File.WriteAllBytes(Path.Combine(dossierTex, nom + "." + ext), png);
        Console.WriteLine($"  ✔ {nom}.{ext} ({bmp.Width}×{bmp.Height})");
    }
    return 0;
}

// --reliefs <chemin moteur>[,…|@fichier] --models <dossier> [--taille N] (2026-12-14, cabine d'essayage) :
// carte de relief propre d'une pièce (« Mesh Normal », T_SK_…_N) en JPEG compact pour le navigateur.
// Le jeu y range le relief en R/V (X/Y, Z à reconstruire) et l'occlusion ambiante en alpha ; le bleu
// n'est PAS la profondeur (≈ 127 sur une surface plane). Sortie : R = X, V = Y, B = occlusion.
// --masques <chemin moteur>[,…|@fichier] --models <dossier> [--taille N] (2026-12-19, constructeur) :
// même chemin que --reliefs, canaux remis dans l'ordre arêtes / dessus / occlusion (voir plus bas).
var modeMasques = Arg("masques") is not null;
var reliefs = Arg("reliefs") ?? Arg("masques");
if (reliefs is not null)
{
    var dossierR = Arg("models") ?? Path.Combine(Directory.GetCurrentDirectory(), "reliefs");
    Directory.CreateDirectory(dossierR);
    var tailleMax = int.TryParse(Arg("taille"), out var tm) ? tm : 1024;
    foreach (var dll in new[] { Arg("detex"), @"J:\Download\Fmodel\Output\.data\Detex.dll",
                                @"J:\Download\dune_extract\CUE4Parse\CUE4Parse-Conversion\Resources\Detex.dll" })
        if (!string.IsNullOrEmpty(dll) && File.Exists(dll)) { CUE4Parse_Conversion.Textures.BC.DetexHelper.Initialize(dll); break; }
    var listeR = reliefs.StartsWith('@')
        ? File.ReadAllLines(reliefs[1..]).Select(l => l.Trim()).Where(l => l.Length > 0)
        : reliefs.Split(',', StringSplitOptions.RemoveEmptyEntries);
    int nR = 0, rateR = 0;
    // Les matériaux citent parfois le dossier avec une autre casse que le pak (« textures » / « Textures »,
    // distilles CHOAM et Convoyeurs) : la clé exacte est retrouvée sans tenir compte de la casse.
    Dictionary<string, string>? sansCasse = null;
    string CleExacte(string c)
    {
        if (provider.Files.ContainsKey(c + ".uasset")) return c;
        sansCasse ??= provider.Files.Keys.Where(k => k.EndsWith(".uasset", StringComparison.OrdinalIgnoreCase))
            .GroupBy(k => k[..^".uasset".Length], StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First()[..^".uasset".Length], StringComparer.OrdinalIgnoreCase);
        return sansCasse.TryGetValue(c, out var vraie) ? vraie : c;
    }
    foreach (var chemin in listeR)
    {
        var sansObjet = chemin.Contains('.') ? chemin[..chemin.LastIndexOf('.')] : chemin;
        var cle = CleExacte(sansObjet.StartsWith("/Game/") ? "DuneSandbox/Content" + sansObjet[5..] : sansObjet);
        var nom = sansObjet[(sansObjet.LastIndexOf('/') + 1)..];
        var dest = Path.Combine(dossierR, nom + ".jpg");
        if (File.Exists(dest)) { nR++; continue; }
        try
        {
            if (!provider.TryLoadPackageObject(cle, out var obj) || obj is not CUE4Parse.UE4.Assets.Exports.Texture.UTexture tex)
            { Console.WriteLine($"  ✘ {nom} — introuvable"); rateR++; continue; }
            var bmp = CUE4Parse_Conversion.Textures.TextureDecoder.Decode(tex, tailleMax);
            if (bmp is null) { rateR++; continue; }
            using var sk = CUE4Parse_Conversion.Textures.TextureEncoder.ToSkBitmap(bmp);
            var px = sk.Pixels;
            // --masques : masque de bâtiment (« Mesh Mask (Non VT) ») → R = arêtes (V du jeu),
            // V = faces du dessus (B), B = occlusion (A). Le rouge du jeu (salissure) n'est pas gardé.
            // L'occlusion n'a pas la même échelle d'un masque à l'autre (moyenne 0,25 sur les murs
            // Atréides, quelques points clairs seulement sur des murs CHOAM) : chaque masque est ramené à
            // une moyenne de 0,72 (les creux restent plus sombres que le reste, la pièce ne noircit pas),
            // et laissé plein (aucune ombre) quand son 99e centile est sous 24 (canal inutilisé) ou quand,
            // même ramené, la moitié de la pièce resterait sous 0,35 (quelques points clairs sur fond noir :
            // ce n'est pas une occlusion, la pièce entière noircirait).
            var echelleAo = 1.0;
            if (modeMasques)
            {
                var histo = new int[256];
                long somme = 0;
                foreach (var c in px) { histo[c.Alpha]++; somme += c.Alpha; }
                int cumul = 0, p99 = 255, mediane = -1;
                for (int k = 0; k < 256; k++)
                {
                    cumul += histo[k];
                    if (mediane < 0 && cumul >= px.Length * 0.5) mediane = k;
                    if (cumul >= px.Length * 0.99) { p99 = k; break; }
                }
                var moyenne = (double)somme / Math.Max(1, px.Length);
                echelleAo = 0.72 * 255.0 / Math.Max(1.0, moyenne);
                if (p99 < 24 || mediane * echelleAo < 0.35 * 255) echelleAo = -1;
            }
            for (int i = 0; i < px.Length; i++) { var c = px[i];
                var ao = echelleAo < 0 ? (byte)255 : (byte)Math.Min(255, (int)Math.Round(c.Alpha * echelleAo));
                px[i] = modeMasques ? new SkiaSharp.SKColor(c.Green, c.Blue, ao, 255) : new SkiaSharp.SKColor(c.Red, c.Green, c.Alpha, 255); }
            using var imgR = new SkiaSharp.SKBitmap(sk.Width, sk.Height, SkiaSharp.SKColorType.Rgba8888, SkiaSharp.SKAlphaType.Opaque);
            imgR.Pixels = px;
            using var jpg = imgR.Encode(SkiaSharp.SKEncodedImageFormat.Jpeg, 88);
            File.WriteAllBytes(dest, jpg.ToArray());
            nR++;
        }
        catch (Exception e) { Console.WriteLine($"  ✘ {nom} — {e.Message}"); rateR++; }
    }
    Console.WriteLine($"{(modeMasques ? "masques" : "reliefs")} : {nR} prêt(s), {rateR} échec(s)");
    return 0;
}

// --terrain <dossier moteur des tuiles> --models <dossier> (2026-11-27) : relief d'une carte,
// pour en tirer une image HD (tools/build_carte_relief.py). Pour chaque tuile de paysage
// (heightmap_xN_yM.umap) : ses textures d'élévation en PNG (<tuile>__Heightmap_K.png, hauteur
// 16 bits dans R et G) et ses LandscapeComponent en JSON (<tuile>.json : position de la
// section, taille, décalage dans la texture). Rien d'autre du niveau n'est lu.
var terrain = Arg("terrain");
if (terrain is not null)
{
    var dossierT = Arg("models") ?? Path.Combine(Directory.GetCurrentDirectory(), "terrain");
    Directory.CreateDirectory(dossierT);
    var prefixe = "DuneSandbox/Content" + (terrain.StartsWith("/Game/") ? terrain[5..] : "/" + terrain.TrimStart('/'));
    var tuiles = provider.Files.Keys.Where(k => k.StartsWith(prefixe, StringComparison.OrdinalIgnoreCase)
        && k.EndsWith(".umap", StringComparison.OrdinalIgnoreCase)).OrderBy(k => k).ToList();
    Console.WriteLine($"terrain : {tuiles.Count} tuile(s) sous {prefixe}");
    foreach (var cle in tuiles)
    {
        var nomTuile = Path.GetFileNameWithoutExtension(cle);
        var objets = provider.LoadPackageObjects(cle[..^5]).ToArray();
        var composants = objets.Where(o => o.ExportType == "LandscapeComponent").ToArray();
        File.WriteAllText(Path.Combine(dossierT, nomTuile + ".json"), JsonConvert.SerializeObject(composants));
        var nTex = 0;
        foreach (var o in objets)
        {
            if (o is not CUE4Parse.UE4.Assets.Exports.Texture.UTexture tex || !o.Name.StartsWith("Heightmap")) continue;
            var bmp = CUE4Parse_Conversion.Textures.TextureDecoder.Decode(tex);
            if (bmp is null) continue;
            var png = CUE4Parse_Conversion.Textures.TextureEncoder.Encode(bmp, CUE4Parse_Conversion.Textures.ETextureFormat.Png, false, out var ext);
            File.WriteAllBytes(Path.Combine(dossierT, $"{nomTuile}__{o.Name}.{ext}"), png);
            nTex++;
        }
        Console.WriteLine($"  {nomTuile} : {composants.Length} composant(s), {nTex} texture(s) d'élévation");
    }
    return 0;
}

// --materiaux <fichier de noms> --models <dossier> (2026-10-24) : pour colorer les modèles du
// planner. Chaque matériau est retrouvé PAR SON NOM dans les paks, exporté en JSON avec toute
// sa lignée de parents (<dossier>/json/<clé du pak>.json), et les textures de ses couches
// (« Layer BaseColor ») et sa grille de couches (OpaqueLayerIndexMap) sont décodées en PNG
// (<dossier>/textures/<nom>.png). Le calcul des couleurs est fait par tools/build_colored_models.js.
var listeMateriaux = Arg("materiaux");
if (listeMateriaux is not null)
{
    var dossierM = Arg("models") ?? Path.Combine(Directory.GetCurrentDirectory(), "materiaux");
    foreach (var dll in new[] { Arg("detex"), @"J:\Download\Fmodel\Output\.data\Detex.dll",
                                @"J:\Download\dune_extract\CUE4Parse\CUE4Parse-Conversion\Resources\Detex.dll" })
        if (!string.IsNullOrEmpty(dll) && File.Exists(dll)) { CUE4Parse_Conversion.Textures.BC.DetexHelper.Initialize(dll); break; }
    var parNom = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    foreach (var k in provider.Files.Keys)
        if (k.EndsWith(".uasset", StringComparison.OrdinalIgnoreCase))
        {
            var nomFichier = k[(k.LastIndexOf('/') + 1)..^".uasset".Length];
            if (!parNom.ContainsKey(nomFichier)) parNom[nomFichier] = k[..^".uasset".Length];
        }
    string? CleDe(string objectPath)   // « /Game/Dune/X/Y.0 » ou « /Game/Dune/X/Y.Y » → clé du pak
    {
        var c = objectPath;
        var point = c.LastIndexOf('.');
        if (point > c.LastIndexOf('/')) c = c[..point];
        if (c.StartsWith("/Game/")) c = "DuneSandbox/Content" + c[5..];
        return provider.Files.ContainsKey(c + ".uasset") ? c : null;
    }
    var faits = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    var texCouches = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    int nMat = 0, introuvables = 0;
    void Exporter(string cle)
    {
        if (!faits.Add(cle)) return;
        var objets = provider.LoadPackageObjects(cle).ToArray();
        if (objets.Length == 0) return;
        var json = JsonConvert.SerializeObject(objets, Formatting.None);
        var dest = Path.Combine(dossierM, "json", cle.Replace('/', Path.DirectorySeparatorChar) + ".json");
        Directory.CreateDirectory(Path.GetDirectoryName(dest)!);
        File.WriteAllText(dest, json);
        nMat++;
        foreach (var o in JArray.Parse(json))
        {
            var props = o["Properties"];
            if (o["Type"]?.ToString() == "Texture2DRefArray" && (o["Name"]?.ToString() ?? "").Contains("Layer BaseColor"))
                foreach (var t in (props?["Textures"] as JArray) ?? new JArray())
                    if ((t as JObject)?["ObjectPath"] is JToken tp && CleDe(tp.ToString()) is string tc) texCouches.Add(tc);
            // Une référence vide sort en JValue null (murs Harkonnen niveau 3) : on vérifie le type.
            if ((props?["OpaqueLayerIndexMap"] as JObject)?["ObjectPath"] is JToken im && CleDe(im.ToString()) is string ic) texCouches.Add(ic);
            if ((props?["Parent"] as JObject)?["ObjectPath"] is JToken pa && CleDe(pa.ToString()) is string pc) Exporter(pc);
        }
    }
    foreach (var nom in File.ReadAllLines(listeMateriaux).Select(l => l.Trim()).Where(l => l.Length > 0))
    {
        if (!parNom.TryGetValue(nom, out var cle)) { introuvables++; continue; }
        try { Exporter(cle); } catch (Exception e) { Console.WriteLine($"  ✘ {nom} — {e.Message}"); }
    }
    Console.WriteLine($"matériaux : {nMat} exporté(s) (parents compris), {introuvables} nom(s) introuvable(s)");
    var dossierT = Path.Combine(dossierM, "textures");
    Directory.CreateDirectory(dossierT);
    int nTex = 0, rateTex = 0;
    foreach (var cle in texCouches)
    {
        var nom = cle[(cle.LastIndexOf('/') + 1)..];
        var dest = Path.Combine(dossierT, nom + ".png");
        var destJpg = Path.Combine(dossierT, nom + ".jpg");
        if (File.Exists(dest) && File.Exists(destJpg)) { nTex++; continue; }
        try
        {
            if (!provider.TryLoadPackageObject(cle, out var obj) || obj is not CUE4Parse.UE4.Assets.Exports.Texture.UTexture tex) { rateTex++; continue; }
            // Plus petit mip de 256 px au plus : le PNG sert aux couleurs moyennes (lu en Node),
            // le JPEG est la texture que le planner applique (2026-10-24 : ~20 Ko au lieu de ~100).
            var bmp = CUE4Parse_Conversion.Textures.TextureDecoder.Decode(tex, 256);
            if (bmp is null) { rateTex++; continue; }
            File.WriteAllBytes(dest, CUE4Parse_Conversion.Textures.TextureEncoder.Encode(bmp, CUE4Parse_Conversion.Textures.ETextureFormat.Png, false, out _));
            using (var sk = CUE4Parse_Conversion.Textures.TextureEncoder.ToSkBitmap(bmp))
            using (var jpg = sk.Encode(SkiaSharp.SKEncodedImageFormat.Jpeg, 85))
                File.WriteAllBytes(destJpg, jpg.ToArray());
            nTex++;
        }
        catch { rateTex++; }
    }
    Console.WriteLine($"textures  : {nTex} décodée(s), {rateTex} échec(s)");
    return 0;
}

var motif = Arg("find");
if (motif is not null)
{
    var trouves = provider.Files.Keys
        .Where(k => k.Contains(motif, StringComparison.OrdinalIgnoreCase)
                 && k.EndsWith(".uasset", StringComparison.OrdinalIgnoreCase))
        .OrderBy(k => k).ToList();
    Console.WriteLine($"\n{trouves.Count} asset(s) contenant « {motif} »");
    var plafond = int.TryParse(Arg("find-limit"), out var fl) ? fl : 60;
    foreach (var k in trouves.Take(plafond)) Console.WriteLine("  " + k);
    if (trouves.Count > plafond) Console.WriteLine($"  … (+{trouves.Count - plafond}, --find-limit pour en voir plus)");
    return 0;
}

var racineSortie = Path.GetFullPath(sortie!);
var total = 0; var ecrits = 0; var inchanges = 0; var rates = new List<string>();
var sec = Drapeau("dry-run");

Console.WriteLine($"sortie : {racineSortie}{(sec ? "   (dry-run : rien ne sera écrit)" : "")}\n");

foreach (var cible in cibles)
{
    // Un « * » dans le chemin = n'importe quel nom de fichier ou de dossier (sans « / ») :
    // « PolarCap_1/SubLevels/*Marker » ne prend que les niveaux de marqueurs, pas les 900.
    var joker = cible.Chemin.Contains('*')
        ? new System.Text.RegularExpressions.Regex(System.Text.RegularExpressions.Regex.Escape(cible.Chemin).Replace(@"\*", "[^/]*"),
                                                   System.Text.RegularExpressions.RegexOptions.IgnoreCase)
        : null;
    var fichiers = provider.Files.Keys.Where(k => (joker?.IsMatch(k) ?? k.Contains(cible.Chemin, StringComparison.OrdinalIgnoreCase))
                                               && k.EndsWith(cible.Ext, StringComparison.OrdinalIgnoreCase)).ToList();

    if (fichiers.Count == 0) { rates.Add($"{cible.Id} : aucun asset pour « {cible.Chemin} »"); continue; }

    var n = 0; var nEcrits = 0;
    foreach (var cle in fichiers)
    {
        var sansExt = cle[..^cible.Ext.Length];
        try
        {
            var objets = provider.LoadPackageObjects(sansExt).ToArray();
            if (objets.Length == 0) continue;
            var json = JsonConvert.SerializeObject(objets, Formatting.Indented);
            n++; total++;

            // Chemin de sortie IDENTIQUE à celui de FModel : <out>/<clé du pak>.json
            var dest = Path.Combine(racineSortie, sansExt.Replace('/', Path.DirectorySeparatorChar) + ".json");
            if (sec) continue;
            Directory.CreateDirectory(Path.GetDirectoryName(dest)!);
            // Ne réécrire que si le contenu change : les dates de fichier servent de signal
            // de fraîcheur à update_datamine.js, les bousculer pour rien brouillerait le
            // diagnostic (et ferait reconstruire des étapes qui n'ont pas lieu d'être).
            if (File.Exists(dest) && File.ReadAllText(dest) == json) { inchanges++; continue; }
            File.WriteAllText(dest, json);
            nEcrits++; ecrits++;
        }
        catch (Exception e) { rates.Add($"{cible.Id} : {sansExt} — {e.Message}"); }
    }
    Console.WriteLine($"  {cible.Id,-18} {n,5} asset(s) lus, {nEcrits,5} écrit(s)"
        + (cible.Note is null ? "" : $"   — {cible.Note}"));
}

// ── Meshes glTF (optionnel, --meshes) ─────────────────────────────────────────────
// Les .glb du planner venaient d'un export glTF fait à la main dans FModel, puis d'une
// recopie par tools/flatten_glb.js. CUE4Parse sait les produire : on part du catalogue
// (base_pieces_v3.json, champ mesh_path) et on écrit models/<nom>.glb — exactement le nom
// que planner_pieces.json référence. Une pièce sans mesh exporté reste un volume gris.
if (Drapeau("meshes"))
{
    var confMeshes = conf["meshes"] as JObject;
    var catalogue = Arg("catalogue") ?? Resoudre(confMeshes?["catalogue"]?.ToString());
    var dossierModels = Arg("models") ?? Resoudre(confMeshes?["out"]?.ToString());
    var filtre = Arg("mesh-filter");
    var refaire = Drapeau("mesh-force");
    // --lod N : niveau de détail simplifié (le plus fin disponible ≤ N). 2026-10-24 : les
    // véhicules recomposés pesaient 1 million de sommets en LOD0, pour un planner vu de loin.
    var lodVoulu = int.TryParse(Arg("lod"), out var lv) ? lv : 0;

    if (catalogue is null || !File.Exists(catalogue) || dossierModels is null)
        Console.WriteLine("\nmeshes : ⚠ catalogue ou dossier de sortie non configuré — étape ignorée");
    else
    {
        // --mesh-liste <fichier> : une liste de chemins moteur (1er champ, séparateur tabulation)
        // REMPLACE le catalogue du planner (2026-11-27 : modèles de l'aperçu Polar Cap).
        var listeMeshes = Arg("mesh-liste");
        var pieces = listeMeshes is not null
            ? new JArray(File.ReadAllLines(listeMeshes).Select(l => l.Split('\t')[0].Trim()).Where(l => l.Length > 0)
                .Select(l => new JObject { ["mesh_path"] = l }))
            : (JObject.Parse(File.ReadAllText(catalogue))["pieces"] as JArray) ?? new JArray();
        // Meshes que le planner utilise SANS qu'une pièce du catalogue les cite (véhicules
        // complets, ornis ailes repliées) : `meshes.extra` de la config, mêmes chemins moteur.
        // Sans cette liste, ils ne venaient que d'un export FModel fait une fois à la main.
        if (listeMeshes is null)
            foreach (var x in (confMeshes?["extra"] as JArray) ?? new JArray())
                pieces.Add(new JObject { ["mesh_path"] = x.ToString() });
        // mesh_path → nom de fichier attendu : dernier segment, sans le suffixe « .Objet ».
        var voulus = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var piece in pieces)
        {
            var mp = piece["mesh_path"]?.ToString();
            if (string.IsNullOrWhiteSpace(mp)) continue;
            if (filtre is not null && !mp.Contains(filtre, StringComparison.OrdinalIgnoreCase)) continue;
            var sansObjet = mp.Contains('.') ? mp[..mp.LastIndexOf('.')] : mp;
            voulus[sansObjet] = sansObjet[(sansObjet.LastIndexOf('/') + 1)..];
        }

        Directory.CreateDirectory(dossierModels);
        var tmp = Path.Combine(Path.GetTempPath(), "duneextract_glb");
        int exportes = 0, presents = 0, echoues = 0;
        Console.WriteLine($"\nmeshes : {voulus.Count} mesh(es) référencé(s) par le catalogue → {dossierModels}");

        foreach (var (chemin, nom) in voulus)
        {
            var dest = Path.Combine(dossierModels, nom + ".glb");
            if (!refaire && File.Exists(dest)) { presents++; continue; }
            try
            {
                // Le catalogue donne un chemin moteur (/Game/…) ; le provider indexe à partir
                // du nom de projet. On traduit, sinon rien ne se charge.
                var cle = chemin.StartsWith("/Game/") ? "DuneSandbox/Content" + chemin[5..] : chemin;
                if (!provider.TryLoadPackageObject(cle, out var obj))
                { echoues++; rates.Add($"mesh {nom} — asset introuvable"); continue; }

                // StaticMesh, ou SkeletalMesh exporté dans sa pose de repos (2026-10-24 : le
                // tank 4MGC n'existe qu'en pièces squelettiques, sans proxy statique).
                var options = new ExporterOptions { MeshFormat = EMeshFormat.Gltf2, ExportMaterials = false,
                    LodFormat = lodVoulu > 0 ? ELodFormat.AllLods : ELodFormat.FirstLod };
                MeshExporter? exporteur = obj switch
                {
                    UStaticMesh sm => new MeshExporter(sm, options),
                    USkeletalMesh sk => new MeshExporter(sk, options),
                    _ => null,
                };
                if (exporteur is null)
                { echoues++; rates.Add($"mesh {nom} — ni StaticMesh ni SkeletalMesh"); continue; }
                if (!exporteur.TryWriteToDir(new DirectoryInfo(tmp), out _, out var ecrit))
                { echoues++; rates.Add($"mesh {nom} — export refusé"); continue; }

                // Tous les LOD écrits (X_LOD0.glb, X_LOD1.glb…) : on garde le plus simple ≤ N.
                if (lodVoulu > 0)
                {
                    var lods = Directory.GetFiles(Path.GetDirectoryName(ecrit)!, nom + "_LOD*.glb")
                        .Select(f => (f, i: int.TryParse(Path.GetFileNameWithoutExtension(f)[(nom.Length + 4)..], out var k) ? k : -1))
                        .Where(x => x.i >= 0 && x.i <= lodVoulu).OrderBy(x => x.i).ToList();
                    if (lods.Count > 0) ecrit = lods[^1].f;
                }
                // L'exporteur range par dossier d'origine : on ramène à plat sous le nom attendu.
                File.Copy(ecrit, dest, true);
                exportes++;
            }
            catch (Exception e) { echoues++; rates.Add($"mesh {nom} — {e.Message}"); }
        }
        Console.WriteLine($"         {exportes} exporté(s) · {presents} déjà présent(s) · {echoues} échec(s)");
        try { if (Directory.Exists(tmp)) Directory.Delete(tmp, true); } catch { }
    }
}

Console.WriteLine($"\n{total} asset(s) traités · {ecrits} écrit(s) · {inchanges} inchangé(s)");
if (rates.Count > 0)
{
    Console.WriteLine($"\n{rates.Count} problème(s) :");
    foreach (var r in rates.Take(20)) Console.WriteLine("  " + r);
    if (rates.Count > 20) Console.WriteLine($"  … (+{rates.Count - 20})");
}
Console.WriteLine("\nRien n'a été commité ni déployé. Enchaîne avec : node tools/update_datamine.js");
return rates.Count > 0 && total == 0 ? 1 : 0;

// ── Utilitaires ───────────────────────────────────────────────────────────────────
string? Chercher(string nom)
{
    foreach (var d in new[] { Directory.GetCurrentDirectory(), racineOutil, Path.Combine(racineOutil, "..", "..", "..") })
    {
        var p = Path.GetFullPath(Path.Combine(d, nom));
        if (File.Exists(p)) return p;
    }
    return null;
}

(string?, string?) LireFModel()
{
    try
    {
        var f = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "FModel", "AppSettings.json");
        if (!File.Exists(f)) return (null, null);
        var s = JObject.Parse(File.ReadAllText(f));
        var dossierPaks = s["GameDirectory"]?.ToString();
        string? mappings = null;
        foreach (var p in (s["PerDirectory"] as JObject)?.Properties() ?? Enumerable.Empty<JProperty>())
        {
            if (!p.Name.Contains("Dune", StringComparison.OrdinalIgnoreCase)) continue;
            foreach (var e in p.Value["Endpoints"] as JArray ?? new JArray())
            {
                var fp = e["FilePath"]?.ToString();
                if (!string.IsNullOrWhiteSpace(fp)) mappings = fp;
            }
        }
        return (dossierPaks, mappings);
    }
    catch { return (null, null); }
}

record Cible(string Id, string Chemin, string Mode, string? Note, string Ext = ".uasset");
