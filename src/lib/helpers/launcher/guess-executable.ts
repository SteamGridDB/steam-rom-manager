import * as path from "path";

// Several candidates and no saved choice: drop obvious helpers/installers and
// pick the one named after the app (e.g. dusklight.exe over
// crashpad_handler.exe). Returns undefined when there is no confident pick.
export function guessExecutable(
  executables: string[],
  identities: (string | undefined)[],
): string | undefined {
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const stem = (file: string) =>
    normalize(path.basename(file, path.extname(file)));
  const helper =
    /crash|unins|setup|install|redist|elevate|update|settings|config|extract|helper/;
  const candidates = executables.filter(
    (file) => !helper.test(path.basename(file).toLowerCase()),
  );
  if (candidates.length === 1) {
    return candidates[0];
  }
  const ids = identities
    .filter((id) => !!id)
    .map(normalize)
    .filter((id) => id.length >= 3);
  const matches = candidates.filter((file) => {
    const name = stem(file);
    return (
      name.length >= 3 &&
      ids.some((id) => id.includes(name) || name.includes(id))
    );
  });
  // Prefer real executables over .bat/.cmd scripts, keeping the order.
  return (
    matches.find((file) => path.extname(file).toLowerCase() === ".exe") ??
    matches[0]
  );
}
