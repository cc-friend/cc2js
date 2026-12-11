# cc2js

[![npm](https://img.shields.io/npm/v/cc2js.svg)](https://www.npmjs.com/package/cc2js)
[![ci](https://github.com/cc-friend/cc2js/actions/workflows/ci.yml/badge.svg)](https://github.com/cc-friend/cc2js/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[English](README.md) | [中文](README.zh.md) | **Français**

> [!IMPORTANT]
> **Claude Code 2.1.337 est la dernière version que cc2js peut convertir.** À partir de la 2.1.339, publiée le 7 décembre 2026, Anthropic compile Claude Code à l'avance (AOT) en code machine : ses binaires ne contiennent plus de JavaScript à convertir. `cc2js`, `latest`, `stable` et toute version plus récente installent donc la **2.1.337** (la 2.1.338 n'a jamais été publiée). Voir [Pourquoi la 2.1.337 est la dernière version](#pourquoi-la-21337-est-la-dernière-version).

Cet outil CLI peut convertir des binaires compilés avec Bun de Claude Code (toute version jusqu'à la 2.1.337) en un build JavaScript pur (Node.js) qui s'exécute sur un simple **Node 18+**. Aucun runtime Bun requis. Basé sur [unbun](https://github.com/cc-friend/unbun).

Claude Code 2.1.112+ d'Anthropic est distribué sous forme de binaire compilé avec [Bun](https://bun.com) ([`--compile`](https://bun.com/docs/bundler/executables)). cc2js le télécharge, analyse le graphe de modules embarqué avec unbun, rend l'entrée exécutable sous Node — en « de-bunnant » l'unique bundle CommonJS des versions plus anciennes, ou en re-bundlant les ~1800 chunks ESM des versions récentes découpées en code-splitting —, le transpile en un unique `cli.js` compatible Node (Node 18 minimum), et embarque ripgrep ainsi que les dépendances d'exécution que Bun fournissait nativement.

## Démarrage rapide

Installez cc2js globalement (vous devez d'abord avoir Node.js) :

```sh
npm i -g cc2js
```

(Ensuite, lancez `cc2js` directement ; ou sautez l'installation et utilisez `npx cc2js` à la place.)

Installer / mettre à jour Claude Code comme commande `cc2` sur le `PATH` (la 2.1.337, dernière version convertible — voir plus haut) :

```sh
cc2js          # = cc2js latest --link-name cc2
cc2            # lancer le Claude Code que cc2js vient d'installer
cc2 --version  # p. ex. 2.1.199 (Claude Code)
```

Ou seulement convertir une version dans un dossier, sans installer (`-o` = ne pas installer) :

```sh
cc2js 2.1.185 -o ./cc
node ./cc/cli.js  # lancer le Claude Code que cc2js vient d'installer
```

Graver des flags dans le lanceur (conservés d'une mise à jour à l'autre ; `--no-cc-flags` les efface) :

```sh
cc2js -- --dangerously-skip-permissions
```

Lister les versions et liens installés, ou tout supprimer :

```sh
cc2js ls
cc2js clean  # supprimer les versions qu'aucune commande n'utilise (--all : tout) ; ou : rm <version>, delink [name]
```

## Pourquoi

Exécuter Claude Code là où le binaire officiel ne le peut pas : des systèmes anciens ou contraints où le binaire Bun signé ou un Node trop récent refuse de démarrer, par exemple, un MacBook macOS 11 Intel (le Node 24+ précompilé meurt avec une erreur libc++), un Linux ancien ou minimal (glibc ancienne ; le ripgrep embarqué est le build statique musl), ou des machines figées sur un vieux Node (images d'entreprise, politiques LTS, bases CI). Le `cli.js` produit par cc2js s'exécute sur tous ces environnements (Node 18+).

Autres usages :

- Lire ou auditer le vrai code source de `cli.js` (esbuild le reformate ; structure lisible, mais noms de variables minifiés).
- Comparer (diff) le `cli.js` de deux versions pour voir ce qui a changé.
- Patcher ou personnaliser via le shim Bun-vers-Node éditable.
- Déboguer sous `node --inspect`, profileurs, outils de couverture ou loaders personnalisés.
- Empreinte plus légère (environ 35 Mo contre 220 Mo pour le binaire).
- Installations reproductibles et hors ligne : construire une fois, exécuter plus tard avec seulement Node.
- Épingler et conserver plusieurs versions côte à côte.

Les addons natifs et `rg` sont spécifiques à la plateforme ; construisez donc avec `--platform` pour votre cible. Le cœur JavaScript est indépendant de la plateforme.

## Utilisation

`npm i -g cc2js` pour installer, puis :

```
cc2js [<version|latest|stable|tarball|binary>] [options]
cc2js                  installer/mettre à jour le dernier en `cc2` (= cc2js latest ; plafonné à 2.1.337)
cc2js ls | rm <version> | delink [name] | clean [--all]   gérer les versions et liens installés

Toute version s'installe par défaut (dans ~/.cc2js, en `cc2` sur le PATH) ; passez -o pour un dossier.

Entrée :
  <version>            p. ex. 2.1.185, ou "latest" / "stable".
                       Toute version plus récente que 2.1.337 installe la 2.1.337 (voir plus bas).
                       Téléchargé depuis downloads.claude.ai (repli sur GitHub, puis npm).
  <tarball|binary>     un claude-*.tar.gz ou un binaire Bun `claude` déjà extrait.

Options :
      --no-link        seulement convertir dans un dossier ; n'installe aucune commande `cc2`
      --link-name <n>  nommer la commande installée (par défaut : cc2)
      --bin-dir <dir>  où va le lanceur (par défaut : ~/.local/bin, ou %USERPROFILE%\.cc2js\bin sous Windows)
      --no-add-path    ne pas ajouter le dossier bin au PATH (à l'installation ; par défaut : l'ajouter)
  -t, --target <t>     cible de transpilation (nodeXX, ≥ node18) ; défaut : le Node qui exécute cc2js
  -p, --platform <p>   plateforme cible (par défaut : cet hôte)
  -o, --out <dir>      convertir dans <dir> (implique --no-link sauf si --link-name est donné)
  -f, --force          reconvertir même si en cache ; écraser un lanceur étranger
      --no-ripgrep     ne pas embarquer ripgrep
      --no-install     ne pas npm install les dépendances d'exécution dans la sortie
      --keep-temp      conserver le répertoire de travail temporaire
  -- <flags>           graver des flags Claude dans le lanceur ; conservés d'une mise à jour à l'autre
      --no-cc-flags    effacer les flags gravés
  -h, --help / -v, --version

Plateformes : linux-x64, linux-x64-musl, linux-arm64, linux-arm64-musl, darwin-x64, darwin-arm64, win32-x64, win32-arm64.

Gestion :
  cc2js ls             lister les versions et liens installés
  cc2js rm <version>   supprimer une version (délie en cascade)
  cc2js delink [name]  supprimer un lanceur (par défaut : cc2)
  cc2js clean          supprimer les versions vers lesquelles aucun lanceur ne pointe (confirmation y/N, ou --yes)
  cc2js clean --all    supprimer toutes les versions et liens, y compris ceux en service
  (tous acceptent --bin-dir <dir>)
```

Avec `-o <dir>` (ou `--no-link`), cc2js convertit dans un dossier contenant `cli.js`, `bun-shim.cjs`, les addons `*.node`, les ressources embarquées que le bundle lit à l'exécution (textes des skills et de la doc), `rg` (`rg.exe` sous Windows), un `package.json` et un `node_modules` (ws, undici, ajv, ajv-formats). `cli.js` s'exécute sur la cible de transpilation et plus récent (par défaut : le Node avec lequel vous avez lancé cc2js ; utilisez `-t node18` pour le build le plus portable). La configuration est lue depuis `~/.claude`, comme le build officiel.

Par défaut (sans `-o`), le build va dans `~/.cc2js/versions/` et un lanceur (par défaut `cc2`) est placé dans `~/.local/bin` (sous Windows : `cc2.cmd` + `cc2.ps1` + un `cc2` pour Git Bash, dans `%USERPROFILE%\.cc2js\bin`). Si ce dossier n'est pas déjà sur votre PATH, cc2js l'y ajoute pour vous — le PATH utilisateur Windows (via l'API d'environnement, pas `setx`), ou votre rc bash/zsh — puis vous ouvrez un nouveau terminal pour qu'il soit pris en compte (aucun processus ne peut modifier un shell déjà ouvert). Il n'ajoute jamais de doublon et laisse intact un PATH déjà fonctionnel ; `--no-add-path` le désactive (affiche la ligne à la place), et fish/tcsh reçoivent toujours une commande manuelle correcte.

Chaque installation/mise à jour indique son résultat : `linked` (première installation), `updated` (`old → new`), ou `unchanged` (déjà à jour).

## Pourquoi la 2.1.337 est la dernière version

cc2js prend le JavaScript que Bun embarque dans le binaire de Claude Code et le fait tourner sous Node. Jusqu'à la 2.1.337, ce JavaScript est entièrement présent : Bun stocke le source de chaque module et l'exécute avec l'interpréteur et le JIT de JavaScriptCore.

À partir de la **2.1.339**, Anthropic compile Claude Code avec le compilateur à l'avance de Bun ([`bun build --compile --aot`](https://bun.com/docs/compiler/executables)). Son [changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) l'indique : *« Changed the binaries for every platform to be compiled ahead of time »* (les binaires de toutes les plateformes sont désormais compilés à l'avance). Bun compile le JavaScript en code machine x64 / ARM64 au moment du build et range ses chaînes et objets dans un tas statique projeté depuis l'exécutable. Les noms des modules sont toujours là, mais leur source est vide. Il n'y a plus de JavaScript à convertir, et le récupérer reviendrait à décompiler du code machine. Ce n'est pas à la portée de cc2js, et une nouvelle version d'unbun n'y changerait rien. (La 2.1.338 n'a jamais été publiée.)

Ce que fait cc2js :

- `cc2js`, `cc2js latest`, `cc2js stable` et toute version explicitement demandée plus récente que la 2.1.337 installent la **2.1.337** à la place, en affichant la raison en rouge gras.
- Une archive ou un binaire local d'une version AOT s'arrête sur une erreur, au lieu de produire un `cli.js` qui ne fait rien.
- La 2.1.337 et toutes les versions antérieures se convertissent comme avant.

cc2js ne peut donc plus suivre les nouvelles versions de Claude Code. Si Anthropic publie de nouveau le JavaScript, cc2js pourra lever ce plafond.

## Fonctionnement

1. Télécharger le binaire Bun depuis downloads.claude.ai (SHA-256 vérifié ; replis sur GitHub et npm).
2. Analyser le graphe de modules embarqué avec [unbun](https://github.com/cc-friend/unbun) et récupérer le module d'entrée, les addons natifs et les ressources embarquées.
3. Rendre l'entrée exécutable sous Node, quelle que soit sa forme. Jusqu'à ~2.1.235, c'est un bundle CommonJS autonome : retirer la directive `// @bun` et invoquer le wrapper que Bun appelle normalement lui-même. À partir de ~2.1.243, c'est un graphe ESM découpé — une entrée de ~20 Ko qui importe ~1800 modules frères `chunk-*.js` — qu'esbuild re-bundle en un unique fichier CommonJS, en traduisant l'`import.meta` de Bun vers ses équivalents Node.
4. Préfixer `bun-shim.cjs` (une réimplémentation Node des API `Bun.*`) et de petits polyfills d'exécution, en abaissant `using` et consorts vers la cible avec esbuild, produisant un unique `cli.js` qui s'exécute de Node 18 à 26+.
5. Écrire les fichiers embarqués à côté : les addons natifs, et les ressources skills/doc que le bundle relit via le système de fichiers virtuel de Bun (les `.zst` sont décompressés en amont si le Node de conversion sait faire du zstd).
6. Ajouter ripgrep et faire un `npm install` des dépendances d'exécution.

## API de bibliothèque

```ts
import { convert } from 'cc2js';

const { version, outDir } = await convert({ input: '2.1.185', platform: 'linux-x64' });
console.log(version, outDir);
```

`convert(options)` se résout en `{ version, platform, outDir, modules }`. Options : `input` (requis), `platform`, `out`, `ripgrep`, `install`, `keepTemp`, `log`. Également exportés : `PLATFORMS`, `hostPlatform`.

## Développement

Nécessite Node.js et Bun 1.4.2. Bun gère les dépendances de développement ; la CLI et ses tests tournent toujours sous Node. La publication passe toujours par npm, pour la publication de confiance OIDC.

```sh
bun install --frozen-lockfile
bun run checkall   # tsc typecheck + biome lint + biome format check + unit tests (no writes)
bun run fixall     # biome autofix (lint + format)
bun run test       # unit tests (tsx + node:test)
bun run build      # compile TypeScript to dist/
bun run e2e        # heavy: convert real releases and run cli.js across Node majors (network)
bun run release:patch   # vbt: bump, commit, tag vX.Y.Z, push → triggers the publish workflow (also :minor / :major)
```

La CI exécute `checkall` sur Node 18–24 à chaque push/PR.

## Licence

MIT
