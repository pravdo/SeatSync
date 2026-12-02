// Generates C# records from libs/contracts/schemas into SeatSync.Contracts/Generated.
// A .NET 10 file-based app: run with `dotnet run libs/contracts/scripts/generate-cs.cs`
// (nx run contracts:generate does this for you).
#:package NJsonSchema.CodeGeneration.CSharp@11.6.2

using System.Text.RegularExpressions;
using NJsonSchema;
using NJsonSchema.CodeGeneration.CSharp;

var contractsRoot = Path.GetFullPath(Path.Combine(AppContext.GetData("EntryPointFileDirectoryPath") as string ?? ".", ".."));
var schemasDir = Path.Combine(contractsRoot, "schemas");
var outDir = Path.Combine(contractsRoot, "dotnet", "SeatSync.Contracts", "Generated");

if (Directory.Exists(outDir))
{
    Directory.Delete(outDir, recursive: true);
}

var count = 0;
foreach (var file in Directory.GetFiles(schemasDir, "*.json", SearchOption.AllDirectories).Order(StringComparer.Ordinal))
{
    var rel = Path.GetRelativePath(schemasDir, file).Replace('\\', '/');
    var match = Regex.Match(rel, @"^([a-z]+)/([a-z-]+)\.v(\d+)\.json$");
    if (!match.Success)
    {
        continue; // The envelope is generic, so it is hand-written (EventEnvelope.cs).
    }

    var context = char.ToUpperInvariant(match.Groups[1].Value[0]) + match.Groups[1].Value[1..];
    var schema = await JsonSchema.FromFileAsync(file);
    var settings = new CSharpGeneratorSettings
    {
        Namespace = $"SeatSync.Contracts.{context}",
        JsonLibrary = CSharpJsonLibrary.SystemTextJson,
        ClassStyle = CSharpClassStyle.Record,
        GenerateNativeRecords = true,
        GenerateNullableReferenceTypes = true,
        GenerateDataAnnotations = false,
        GenerateOptionalPropertiesAsNullable = true,
        ArrayType = "System.Collections.Generic.IReadOnlyList",
        ArrayInstanceType = "System.Collections.Generic.List",
    };

    var code = new CSharpGenerator(schema, settings).GenerateFile();
    var outFile = Path.Combine(outDir, context, schema.Title + ".cs");
    Directory.CreateDirectory(Path.GetDirectoryName(outFile)!);
    await File.WriteAllTextAsync(outFile, code);
    count++;
}

Console.WriteLine($"Generated C# for {count} event schemas.");
