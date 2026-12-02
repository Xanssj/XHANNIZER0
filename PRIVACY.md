# Privacidad de XHANNIZER0

Última actualización: 26 de noviembre de 2026

XHANNIZER0 es una app de escritorio de **xhanni (Xhanni Studios)**. Funciona en tu PC y **no tiene cuentas, publicidad ni telemetría**: no nos envía datos tuyos, de tu hardware ni de cómo la usas.

Esta política complementa la [política de privacidad de xhanni](https://xhannistudios.org/privacidad), que cubre el sitio web, el bot Allmighty y el soporte por Discord.

## 1. Qué queda guardado en tu PC

Todo se guarda solo en tu equipo y puedes borrarlo cuando quieras:

| Qué | Dónde | Para qué |
| --- | --- | --- |
| Respaldos de seguridad y su diario de cambios | `%USERPROFILE%\XhanniBackups\XHANNIZER0` | Poder deshacer lo que la app cambió |
| Historial de acciones y registro de errores | Carpeta de datos de la app¹ | Mostrarte qué hizo la app y ayudar a resolver fallas |
| Mediciones «Antes y después» y estado del Piloto automático | Carpeta de datos de la app¹ | Comparar la mejora y continuar después de reiniciar |
| Mis perfiles guardados (`mis-perfiles.json`) | Carpeta de datos de la app¹ | Reutilizar tus listas de programas y ajustes sin archivos sueltos |
| Tamaño de ventana, tema, idioma, modo técnico y notificaciones | Carpeta de datos de la app¹ | Recordar tus preferencias |

¹ `%APPDATA%\XHANNIZER0`.

## 2. A qué se conecta y por qué

XHANNIZER0 solo se conecta a internet para hacer lo que le pides:

| Servicio | Para qué |
| --- | --- |
| **GitHub** (`api.github.com`, `raw.githubusercontent.com`) | Ver si hay una versión nueva de la app, bajar correcciones del catálogo y las versiones de los emuladores |
| **WinGet / Microsoft Store** | Instalar, desinstalar y actualizar los programas que eliges |
| **Windows Update** | Buscar e instalar drivers oficiales |
| **MSI (`msi.com` / `download.msi.com`) y sitios oficiales de fabricantes** | Consultar/descargar BIOS verificadas por SHA-256 y drivers o programas que no están en WinGet |
| **ASUS (`www.asus.com` / `dlcdnets.asus.com`)** | Solo si tocas «Actualizar VBIOS» con una tarjeta ASUS: consultar la última versión del actualizador oficial y descargarlo verificado por SHA-256 |
| **Servidores DNS públicos** (`1.1.1.1`, `8.8.8.8`, `9.9.9.9`, `94.140.14.14`, `208.67.222.222`) | Medir la latencia real (ping ICMP) en el comparador de Red / DNS |
| **Google Favicons** (`www.google.com/s2/favicons`) | Cargar los íconos visuales de los programas y emuladores del catálogo (solo envía el dominio del software, sin datos tuyos ni del equipo) |

Estas conexiones las hace tu PC directamente con cada servicio; xhanni no recibe esos datos. Cada servicio tiene su propia política de privacidad.

## 3. Diagnóstico y soporte

El botón **Exportar diagnóstico** crea un archivo `.zip` en tu PC con el hardware detectado, el resultado del chequeo, la lista de respaldos, el historial de acciones y los errores. **Incluye el nombre del equipo y rutas de carpetas**, pero no contraseñas ni archivos personales. La app no lo envía: tú decides si lo compartes en un ticket de soporte, y en ese caso se aplica la [política de privacidad de xhanni](https://xhannistudios.org/privacidad).

El **informe para el cliente** (Modo técnico) también se genera solo en tu PC, con los datos que escribes.

## 4. Tus derechos y contacto

Como XHANNIZER0 no nos envía datos, no tenemos datos tuyos de la app que entregar o borrar. Para borrar lo que guarda en tu PC, elimina las carpetas de la sección 1.

Para cualquier consulta, abre un ticket de soporte en el [Discord oficial de xhanni](https://discord.gg/QKmUekvX2X). Tratamos los datos según la Ley 19.628 de Chile y, desde su entrada en vigencia, la Ley 21.719 que la reemplaza.
