# Code signing policy / Política de firma de código

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

*Firma de código gratuita de SignPath.io, certificado de SignPath Foundation.*

## What is signed / Qué se firma

Only the official XHANNIZER0 Windows installer (`XHANNIZER0-<version>-x64-nsis.exe`) built by the GitHub Actions workflow [`release.yml`](.github/workflows/release.yml) from a version tag of this repository. Nothing built on a personal computer is signed.

*Solo el instalador oficial que compila GitHub Actions desde una etiqueta de versión de este repositorio. Nada compilado en un PC personal se firma.*

## Team roles / Roles

| Role | Members |
| --- | --- |
| Committers and reviewers | Members of the [Xanssj/XHANNIZER0](https://github.com/Xanssj/XHANNIZER0) repository with write access |
| Approvers (each signing request) | [Xanssj](https://github.com/Xanssj) (owner) |

Every change reaches `main` through a reviewed commit or pull request. Every signing request is approved by hand by an approver. All members use multi-factor authentication on GitHub and SignPath.

*Cada cambio llega a `main` revisado, y cada firma la aprueba a mano el dueño. Todos usan verificación en dos pasos.*

## Privacy / Privacidad

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. See [PRIVACY.md](PRIVACY.md) for every connection the app makes and why.

*La app no envía información a otros sistemas salvo cuando el usuario lo pide. Todas las conexiones están en [PRIVACY.md](PRIVACY.md).*
