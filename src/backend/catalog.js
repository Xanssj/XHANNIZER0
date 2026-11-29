'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files';
const PROGRAM_FILES_X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
const LOCAL_APPDATA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');

function iconFromDomain(domain) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

const CATALOG = [
  // =========================================================================
  // HERRAMIENTAS (20)
  // =========================================================================
  {
    id: 'geek-uninstaller',
    section: 'herramientas',
    name: 'Geek Uninstaller',
    vendor: 'Thomas Koen',
    iconUrl: iconFromDomain('geekuninstaller.com'),
    description: 'Desinstalador portátil ultraligero que elimina programas y limpia rastros residuales del registro y carpetas.',
    wingetId: 'GeekUninstaller.GeekUninstaller',
    officialUrl: 'https://geekuninstaller.com/',
    downloadUrl: 'https://geekuninstaller.com/geek.zip',
    sizeHint: '2.6 MB',
    tags: ['Limpieza', 'Portátil'],
    registryMatch: /geek\s*uninstaller/i,
    checkPaths: [
      path.join(LOCAL_APPDATA, 'Microsoft', 'WinGet', 'Links', 'geek.exe'),
      path.join(PROGRAM_FILES, 'Geek Uninstaller', 'geek.exe'),
    ],
  },
  {
    id: 'hwmonitor',
    section: 'herramientas',
    name: 'HWMonitor',
    vendor: 'CPUID',
    iconUrl: iconFromDomain('cpuid.com'),
    description: 'Monitoriza en tiempo real temperaturas, voltajes, consumo energético y velocidades de ventiladores del PC.',
    wingetId: 'CPUID.HWMonitor',
    officialUrl: 'https://www.cpuid.com/softwares/hwmonitor.html',
    downloadUrl: 'https://www.cpuid.com/softwares/hwmonitor.html',
    sizeHint: '3.4 MB',
    tags: ['Sensores', 'Temperaturas'],
    registryMatch: /hwmonitor/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'CPUID', 'HWMonitor', 'HWMonitor.exe'),
      path.join(PROGRAM_FILES_X86, 'CPUID', 'HWMonitor', 'HWMonitor.exe'),
    ],
  },
  {
    id: 'cpu-z',
    section: 'herramientas',
    name: 'CPU-Z',
    vendor: 'CPUID',
    iconUrl: iconFromDomain('cpuid.com'),
    description: 'Diagnóstico preciso del procesador, frecuencias, caché, placa madre, BIOS y perfiles XMP/EXPO de RAM.',
    wingetId: 'CPUID.CPU-Z',
    officialUrl: 'https://www.cpuid.com/softwares/cpu-z.html',
    downloadUrl: 'https://www.cpuid.com/softwares/cpu-z.html',
    sizeHint: '2.4 MB',
    tags: ['CPU', 'RAM / BIOS'],
    registryMatch: /cpu-?z/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'CPUID', 'CPU-Z', 'cpuz.exe'),
      path.join(PROGRAM_FILES_X86, 'CPUID', 'CPU-Z', 'cpuz.exe'),
    ],
  },
  {
    id: 'gpu-z',
    section: 'herramientas',
    name: 'GPU-Z',
    vendor: 'TechPowerUp',
    iconUrl: iconFromDomain('techpowerup.com'),
    description: 'Información completa de la tarjeta gráfica, PCIe, VRAM, sensores en vivo y verificación de BIOS de GPU.',
    wingetId: 'TechPowerUp.GPU-Z',
    officialUrl: 'https://www.techpowerup.com/gpuz/',
    downloadUrl: 'https://www.techpowerup.com/download/techpowerup-gpu-z/',
    sizeHint: '10.8 MB',
    tags: ['GPU', 'Sensores'],
    registryMatch: /gpu-?z/i,
    checkPaths: [
      path.join(PROGRAM_FILES_X86, 'GPU-Z', 'GPU-Z.exe'),
      path.join(PROGRAM_FILES, 'GPU-Z', 'GPU-Z.exe'),
    ],
  },
  {
    id: 'furmark2',
    section: 'herramientas',
    name: 'FurMark 2',
    vendor: 'Geeks3D',
    iconUrl: iconFromDomain('geeks3d.com'),
    description: 'Prueba de estrés térmico y benchmark OpenGL/Vulkan para validar estabilidad y refrigeración de la GPU.',
    wingetId: 'Geeks3D.FurMark.2',
    officialUrl: 'https://geeks3d.com/furmark/',
    downloadUrl: 'https://geeks3d.com/furmark/downloads/',
    sizeHint: '24 MB',
    tags: ['Estrés GPU', 'Benchmark'],
    registryMatch: /furmark/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'Geeks3D', 'FurMark2_x64', 'FurMark_GUI.exe'),
      path.join(PROGRAM_FILES_X86, 'Geeks3D', 'FurMark2', 'FurMark_GUI.exe'),
    ],
  },
  {
    id: 'hwinfo64',
    section: 'herramientas',
    name: 'HWiNFO64',
    vendor: 'REALiX',
    iconUrl: iconFromDomain('hwinfo.com'),
    description: 'Telemetría de nivel profesional para CPU, VRM, hotspot de GPU, NVMe y voltajes exactos.',
    recommended: true,
    recommendedLabel: 'Pro',
    wingetId: 'REALiX.HWiNFO',
    officialUrl: 'https://www.hwinfo.com/',
    downloadUrl: 'https://www.hwinfo.com/download/',
    sizeHint: '12 MB',
    tags: ['Sensores Pro', 'Diagnóstico'],
    registryMatch: /hwinfo/i,
    checkPaths: [path.join(PROGRAM_FILES, 'HWiNFO64', 'HWiNFO64.EXE')],
  },
  {
    id: 'msi-afterburner',
    section: 'herramientas',
    name: 'MSI Afterburner',
    vendor: 'MSI / Guru3D',
    iconUrl: iconFromDomain('msi.com'),
    description: 'Control de curvas de ventilador de GPU, undervolt, overclock y estadísticas en pantalla (FPS/frametime) con RTSS.',
    wingetId: 'Guru3D.Afterburner',
    officialUrl: 'https://www.msi.com/Landing/afterburner/graphics-cards',
    downloadUrl: 'https://www.msi.com/Landing/afterburner/graphics-cards',
    sizeHint: '54 MB',
    tags: ['GPU', 'OSD / FPS'],
    registryMatch: /msi afterburner/i,
    checkPaths: [path.join(PROGRAM_FILES_X86, 'MSI Afterburner', 'MSIAfterburner.exe')],
  },
  {
    id: 'occt',
    section: 'herramientas',
    name: 'OCCT',
    vendor: 'OCBASE',
    iconUrl: iconFromDomain('ocbase.com'),
    description: 'Suite todo-en-uno de pruebas de estabilidad para CPU, RAM, VRAM, GPU y fuente de poder con detección de errores.',
    wingetId: 'OCBase.OCCT.Personal',
    officialUrl: 'https://www.ocbase.com/',
    downloadUrl: 'https://www.ocbase.com/download',
    sizeHint: '48 MB',
    tags: ['Estabilidad', 'CPU / RAM / PSU'],
    registryMatch: /\bocct\b/i,
    checkPaths: [],
  },
  {
    id: 'fan-control',
    section: 'herramientas',
    name: 'Fan Control',
    vendor: 'Rem0o',
    iconUrl: iconFromDomain('getfancontrol.com'),
    description: 'Controlador open-source ligero para crear curvas inteligentes de ventiladores de gabinete y GPU sin bloatware.',
    wingetId: 'Rem0o.FanControl',
    officialUrl: 'https://getfancontrol.com/',
    downloadUrl: 'https://github.com/Rem0o/FanControl.Releases/releases',
    sizeHint: '32 MB',
    tags: ['Ventiladores', 'Open Source'],
    registryMatch: /fan\s*control/i,
    checkPaths: [path.join(PROGRAM_FILES, 'FanControl', 'FanControl.exe')],
  },
  {
    id: 'ddu',
    section: 'herramientas',
    name: 'DDU (Display Driver Uninstaller)',
    vendor: 'Wagnardsoft',
    iconUrl: iconFromDomain('wagnardsoft.com'),
    description: 'Elimina por completo restos de drivers NVIDIA, AMD o Intel en Modo Seguro para instalaciones limpias sin fallas.',
    wingetId: 'Wagnardsoft.DisplayDriverUninstaller',
    officialUrl: 'https://www.wagnardsoft.com/display-driver-uninstaller-ddu',
    downloadUrl: 'https://www.wagnardsoft.com/display-driver-uninstaller-ddu',
    sizeHint: '2.2 MB',
    tags: ['Drivers GPU', 'Limpieza profunda'],
    registryMatch: /display driver uninstaller/i,
    checkPaths: [],
  },
  {
    id: 'nvcleanstall',
    section: 'herramientas',
    name: 'NVCleanstall',
    vendor: 'TechPowerUp',
    iconUrl: iconFromDomain('techpowerup.com'),
    description: 'Instala únicamente el driver limpio de NVIDIA sin telemetría ni componentes innecesarios.',
    wingetId: 'TechPowerUp.NVCleanstall',
    officialUrl: 'https://www.techpowerup.com/nvcleanstall/',
    downloadUrl: 'https://www.techpowerup.com/download/techpowerup-nvcleanstall/',
    sizeHint: '4.5 MB',
    tags: ['NVIDIA', 'Driver limpio'],
    registryMatch: /nvcleanstall/i,
    checkPaths: [],
  },
  {
    id: 'crystaldiskinfo',
    section: 'herramientas',
    name: 'CrystalDiskInfo',
    vendor: 'Crystal Dew World',
    iconUrl: iconFromDomain('crystalmark.info'),
    description: 'Revisa el estado SMART, porcentaje de vida útil, temperatura y horas de uso de tus discos SSD y NVMe.',
    wingetId: 'CrystalDewWorld.CrystalDiskInfo',
    officialUrl: 'https://crystalmark.info/en/software/crystaldiskinfo/',
    downloadUrl: 'https://crystalmark.info/en/download/',
    sizeHint: '6.5 MB',
    tags: ['SSD / NVMe', 'Salud'],
    registryMatch: /crystaldiskinfo/i,
    checkPaths: [path.join(PROGRAM_FILES, 'CrystalDiskInfo', 'DiskInfo64.exe')],
  },
  {
    id: 'crystaldiskmark',
    section: 'herramientas',
    name: 'CrystalDiskMark',
    vendor: 'Crystal Dew World',
    iconUrl: iconFromDomain('crystalmark.info'),
    description: 'Mide la velocidad real de lectura y escritura secuencial y aleatoria de tus unidades NVMe y SATA.',
    wingetId: 'CrystalDewWorld.CrystalDiskMark',
    officialUrl: 'https://crystalmark.info/en/software/crystaldiskmark/',
    downloadUrl: 'https://crystalmark.info/en/download/',
    sizeHint: '4.2 MB',
    tags: ['Benchmark', 'SSD'],
    registryMatch: /crystaldiskmark/i,
    checkPaths: [path.join(PROGRAM_FILES, 'CrystalDiskMark8', 'DiskMark64.exe')],
  },
  {
    id: 'wiztree',
    section: 'herramientas',
    name: 'WizTree',
    vendor: 'Antibody Software',
    iconUrl: iconFromDomain('diskanalyzer.com'),
    description: 'Analizador instantáneo de espacio en disco que lee la tabla MFT de NTFS en segundos para detectar qué ocupa espacio.',
    wingetId: 'AntibodySoftware.WizTree',
    officialUrl: 'https://diskanalyzer.com/',
    downloadUrl: 'https://diskanalyzer.com/download',
    sizeHint: '5.5 MB',
    tags: ['Discos', 'Ultrarrápido'],
    registryMatch: /wiztree/i,
    checkPaths: [path.join(PROGRAM_FILES, 'WizTree', 'WizTree64.exe')],
  },
  {
    id: 'powertoys',
    section: 'herramientas',
    name: 'Microsoft PowerToys',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('learn.microsoft.com'),
    description: 'Suite oficial de utilidades avanzadas: FancyZones, buscador rápido, selector de color, OCR de pantalla y más.',
    wingetId: 'Microsoft.PowerToys',
    officialUrl: 'https://learn.microsoft.com/windows/powertoys/',
    downloadUrl: 'https://github.com/microsoft/PowerToys/releases',
    sizeHint: '240 MB',
    tags: ['Windows 11', 'Productividad'],
    registryMatch: /powertoys/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'PowerToys', 'PowerToys.exe'),
      path.join(LOCAL_APPDATA, 'PowerToys', 'PowerToys.exe'),
    ],
  },
  {
    id: 'rufus',
    section: 'herramientas',
    name: 'Rufus',
    vendor: 'Pete Batard',
    iconUrl: iconFromDomain('rufus.ie'),
    description: 'Crea memorias USB booteables limpias de Windows 11 o Linux en segundos con opciones avanzadas.',
    wingetId: 'Rufus.Rufus',
    officialUrl: 'https://rufus.ie/',
    downloadUrl: 'https://rufus.ie/',
    sizeHint: '1.5 MB',
    tags: ['USB Boot', 'Open Source'],
    registryMatch: /\brufus\b/i,
    checkPaths: [],
  },
  {
    id: 'obs-studio',
    kinds: ['video'],
    section: 'utilidades',
    name: 'OBS Studio',
    vendor: 'OBS Project',
    iconUrl: iconFromDomain('obsproject.com'),
    description: 'Estándar open-source para grabación de pantalla sin marca de agua, clips NVENC y streaming profesional.',
    wingetId: 'OBSProject.OBSStudio',
    officialUrl: 'https://obsproject.com/',
    downloadUrl: 'https://obsproject.com/download',
    sizeHint: '132 MB',
    tags: ['Multimedia', 'Grabación / Stream'],
    registryMatch: /obs studio/i,
    checkPaths: [path.join(PROGRAM_FILES, 'obs-studio', 'bin', '64bit', 'obs64.exe')],
  },
  {
    id: 'sharex',
    section: 'utilidades',
    name: 'ShareX',
    vendor: 'ShareX Team',
    iconUrl: iconFromDomain('getsharex.com'),
    description: 'Capturas de pantalla, GIFs, OCR instantáneo, anotaciones y flujos automatizados sin anuncios.',
    wingetId: 'ShareX.ShareX',
    officialUrl: 'https://getsharex.com/',
    downloadUrl: 'https://getsharex.com/',
    sizeHint: '10 MB',
    tags: ['Utilidad', 'Capturas / OCR'],
    registryMatch: /sharex/i,
    checkPaths: [path.join(PROGRAM_FILES, 'ShareX', 'ShareX.exe')],
  },
  {
    id: 'system-informer',
    section: 'herramientas',
    name: 'System Informer',
    vendor: 'Winsider SS',
    iconUrl: iconFromDomain('systeminformer.sourceforge.io'),
    description: 'Administrador de tareas avanzado open-source para inspeccionar procesos, red, servicios y uso real de GPU/I/O.',
    wingetId: 'WinsiderSS.SystemInformer',
    officialUrl: 'https://systeminformer.sourceforge.io/',
    downloadUrl: 'https://systeminformer.sourceforge.io/downloads',
    sizeHint: '18 MB',
    tags: ['Procesos', 'Avanzado'],
    registryMatch: /system informer/i,
    checkPaths: [path.join(PROGRAM_FILES, 'SystemInformer', 'SystemInformer.exe')],
  },
  {
    id: 'monitorian',
    section: 'herramientas',
    name: 'Monitorian',
    vendor: 'emoacht',
    iconUrl: iconFromDomain('github.com'),
    description: 'Ajusta el brillo físico de varios monitores externos (DDC/CI) directamente desde la barra de tareas.',
    wingetId: 'emoacht.Monitorian',
    officialUrl: 'https://github.com/emoacht/Monitorian',
    downloadUrl: 'https://github.com/emoacht/Monitorian/releases',
    sizeHint: '2.1 MB',
    tags: ['Monitores', 'Brillo DDC/CI'],
    registryMatch: /monitorian/i,
    checkPaths: [],
  },

  // =========================================================================
  // LAUNCHERS / GAMING (18)
  // =========================================================================
  {
    id: 'steam',
    section: 'launchers',
    name: 'Steam',
    vendor: 'Valve',
    iconUrl: iconFromDomain('store.steampowered.com'),
    description: 'Plataforma principal de juegos para PC con biblioteca, Workshop, Remote Play y shaders precompilados.',
    wingetId: 'Valve.Steam',
    officialUrl: 'https://store.steampowered.com/about/',
    downloadUrl: 'https://cdn.fastly.steamstatic.com/client/installer/SteamSetup.exe',
    sizeHint: '2.3 MB (Online)',
    tags: ['Gaming', 'Biblioteca'],
    registryMatch: /^steam$/i,
    checkPaths: [
      path.join(PROGRAM_FILES_X86, 'Steam', 'steam.exe'),
      path.join(PROGRAM_FILES, 'Steam', 'steam.exe'),
    ],
  },
  {
    id: 'epic-games',
    section: 'launchers',
    name: 'Epic Games Launcher',
    vendor: 'Epic Games',
    iconUrl: iconFromDomain('store.epicgames.com'),
    description: 'Launcher oficial para Fortnite, juegos gratuitos semanales y motor Unreal Engine.',
    wingetId: 'EpicGames.EpicGamesLauncher',
    officialUrl: 'https://store.epicgames.com/',
    downloadUrl: 'https://launcher-public-service-prod06.ol.epicgames.com/launcher/api/installer/download/EpicGamesLauncherInstaller.msi',
    sizeHint: '45 MB',
    tags: ['Gaming', 'Unreal'],
    registryMatch: /epic games launcher/i,
    checkPaths: [
      path.join(PROGRAM_FILES_X86, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win64', 'EpicGamesLauncher.exe'),
      path.join(PROGRAM_FILES_X86, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win32', 'EpicGamesLauncher.exe'),
    ],
  },
  {
    id: 'ea-app',
    section: 'launchers',
    name: 'EA App',
    vendor: 'Electronic Arts',
    iconUrl: iconFromDomain('ea.com'),
    description: 'Cliente oficial de Electronic Arts para FC, Battlefield, Apex Legends y catálogo EA Play.',
    wingetId: 'ElectronicArts.EADesktop',
    officialUrl: 'https://www.ea.com/ea-app',
    downloadUrl: 'https://origin-a.akamaihd.net/EA-Desktop-Client-Download/installer-releases/EAappInstaller.exe',
    sizeHint: '4.8 MB (Online)',
    tags: ['Gaming', 'EA Play'],
    registryMatch: /^ea app$|ea desktop/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Electronic Arts', 'EA Desktop', 'EA Desktop', 'EADesktop.exe')],
  },
  {
    id: 'riot-client',
    section: 'launchers',
    name: 'Riot Client',
    vendor: 'Riot Games',
    iconUrl: iconFromDomain('riotgames.com'),
    description: 'Launcher unificado de Riot Games para VALORANT, League of Legends y Teamfight Tactics.',
    wingetId: 'RiotGames.Valorant.LATAM', // WinGet publica el cliente por región; LATAM para Chile
    officialUrl: 'https://www.riotgames.com/',
    downloadUrl: 'https://valorant.secure.dyn.riotcdn.net/channels/public/x/installer/current/live.live.na.exe',
    sizeHint: '66 MB',
    tags: ['Gaming', 'Competitivo'],
    registryMatch: /riot client|valorant|league of legends/i,
    checkPaths: [
      'C:\\Riot Games\\Riot Client\\RiotClientServices.exe',
      path.join(PROGRAM_FILES, 'Riot Games', 'Riot Client', 'RiotClientServices.exe'),
    ],
  },
  {
    id: 'nvidia-app',
    section: 'launchers',
    name: 'NVIDIA App',
    vendor: 'NVIDIA',
    iconUrl: iconFromDomain('nvidia.com'),
    description: 'Centro moderno de NVIDIA para drivers Game Ready/Studio, ShadowPlay, filtros y optimización sin cuenta obligatoria.',
    wingetId: null, // NVIDIA App ya no está en WinGet: se instala desde su sitio oficial
    officialUrl: 'https://www.nvidia.com/es-la/software/nvidia-app/',
    downloadUrl: 'https://www.nvidia.com/es-la/software/nvidia-app/',
    sizeHint: '148 MB',
    tags: ['GPU NVIDIA', 'Overlay'],
    registryMatch: /nvidia app/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'NVIDIA Corporation', 'NVIDIA app', 'CEF', 'NVIDIA app.exe'),
      path.join(PROGRAM_FILES, 'NVIDIA Corporation', 'NVIDIA App', 'NVIDIA App.exe'),
    ],
  },
  {
    id: 'battlenet',
    section: 'launchers',
    name: 'Battle.net',
    vendor: 'Blizzard Entertainment',
    iconUrl: iconFromDomain('battle.net'),
    description: 'Launcher oficial de Blizzard para Overwatch 2, Call of Duty, Diablo IV y World of Warcraft.',
    wingetId: 'Blizzard.BattleNet',
    officialUrl: 'https://download.battle.net/',
    downloadUrl: 'https://downloader.battle.net/download/getInstaller?os=win&installer=Battle.net-Setup.exe',
    sizeHint: '4.5 MB (Online)',
    tags: ['Blizzard', 'Gaming'],
    registryMatch: /battle\.net/i,
    checkPaths: [path.join(PROGRAM_FILES_X86, 'Battle.net', 'Battle.net Launcher.exe')],
  },
  {
    id: 'ubisoft-connect',
    section: 'launchers',
    name: 'Ubisoft Connect',
    vendor: 'Ubisoft',
    iconUrl: iconFromDomain('ubisoft.com'),
    description: 'Plataforma oficial para Rainbow Six Siege, Assassin’s Creed, Far Cry y recompensas multiplataforma.',
    wingetId: 'Ubisoft.Connect',
    officialUrl: 'https://www.ubisoft.com/ubisoft-connect',
    downloadUrl: 'https://ubi.li/4vxt9',
    sizeHint: '165 MB',
    tags: ['Ubisoft', 'Gaming'],
    registryMatch: /ubisoft connect/i,
    checkPaths: [path.join(PROGRAM_FILES_X86, 'Ubisoft', 'Ubisoft Game Launcher', 'UbisoftConnect.exe')],
  },
  {
    id: 'rockstar-launcher',
    section: 'launchers',
    name: 'Rockstar Games Launcher',
    vendor: 'Rockstar Games',
    iconUrl: iconFromDomain('rockstargames.com'),
    description: 'Launcher oficial para GTA V, Red Dead Redemption 2 y títulos clásicos de Rockstar con guardado en la nube.',
    wingetId: 'RockstarGames.Launcher',
    officialUrl: 'https://socialclub.rockstargames.com/rockstar-games-launcher',
    downloadUrl: 'https://gamedownloads.rockstargames.com/public/installer/Rockstar-Games-Launcher.exe',
    sizeHint: '88 MB',
    tags: ['Rockstar', 'GTA / RDR2'],
    registryMatch: /rockstar games launcher/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Rockstar Games', 'Launcher', 'Launcher.exe')],
  },
  {
    id: 'gog-galaxy',
    section: 'launchers',
    name: 'GOG Galaxy',
    vendor: 'GOG.com',
    iconUrl: iconFromDomain('gog.com'),
    description: 'Launcher sin DRM de CD Projekt / GOG con integración de bibliotecas externas y respaldo offline.',
    wingetId: 'GOG.Galaxy',
    officialUrl: 'https://www.gog.com/galaxy',
    downloadUrl: 'https://www.gog.com/galaxy',
    sizeHint: '210 MB',
    tags: ['DRM-Free', 'Biblioteca'],
    registryMatch: /gog galaxy/i,
    checkPaths: [path.join(PROGRAM_FILES_X86, 'GOG Galaxy', 'GalaxyClient.exe')],
  },
  {
    id: 'xbox-app',
    section: 'launchers',
    name: 'Xbox App (PC Game Pass)',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('xbox.com'),
    description: 'Aplicación oficial de Xbox en Windows para PC Game Pass, Cloud Gaming y compras de Microsoft Store.',
    wingetId: '9MV0B5HZVK9Z',
    wingetSource: 'msstore',
    officialUrl: 'https://www.xbox.com/apps/xbox-app-for-pc',
    downloadUrl: 'https://www.xbox.com/apps/xbox-app-for-pc',
    sizeHint: 'MS Store',
    tags: ['Game Pass', 'Oficial'],
    appxMatch: /Microsoft\.GamingApp/i,
    checkPaths: [],
  },
  {
    id: 'discord',
    section: 'launchers',
    name: 'Discord',
    vendor: 'Discord Inc.',
    iconUrl: iconFromDomain('discord.com'),
    description: 'Voz de baja latencia, transmisión de pantalla y comunidades para gaming y desarrollo.',
    wingetId: 'Discord.Discord',
    officialUrl: 'https://discord.com/',
    downloadUrl: 'https://discord.com/api/downloads/distributions/app/installers/latest?channel=stable&platform=win&arch=x64',
    sizeHint: '95 MB',
    tags: ['Voz / Chat', 'Streaming'],
    registryMatch: /^discord$/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Discord', 'Update.exe')],
  },
  {
    id: 'minecraft-launcher',
    section: 'launchers',
    name: 'Minecraft Launcher',
    vendor: 'Mojang / Microsoft',
    iconUrl: iconFromDomain('minecraft.net'),
    description: 'Launcher oficial para Minecraft Java Edition, Bedrock Edition y Minecraft Dungeons.',
    wingetId: 'Mojang.MinecraftLauncher',
    officialUrl: 'https://www.minecraft.net/download',
    downloadUrl: 'https://aka.ms/minecraftClientGameCoreWindows',
    sizeHint: '16 MB (Online)',
    tags: ['Minecraft', 'Oficial'],
    appxMatch: /Microsoft\.4297127D64EC6/i,
    registryMatch: /minecraft launcher/i,
    checkPaths: [],
  },
  {
    id: 'modrinth',
    section: 'launchers',
    name: 'Modrinth App',
    vendor: 'Modrinth',
    iconUrl: iconFromDomain('modrinth.com'),
    description: 'Launcher open-source rápido y moderno para instancias, mods, shaders y modpacks de Minecraft.',
    wingetId: 'Modrinth.ModrinthApp',
    officialUrl: 'https://modrinth.com/app',
    downloadUrl: 'https://modrinth.com/app',
    sizeHint: '45 MB',
    tags: ['Mods', 'Open Source'],
    registryMatch: /modrinth/i,
    checkPaths: [],
  },
  {
    id: 'curseforge',
    section: 'launchers',
    name: 'CurseForge',
    vendor: 'Overwolf',
    iconUrl: iconFromDomain('curseforge.com'),
    description: 'Gestor oficial de mods y addons para Minecraft, World of Warcraft, Sims 4 y más juegos.',
    wingetId: 'Overwolf.CurseForge',
    officialUrl: 'https://www.curseforge.com/download/app',
    downloadUrl: 'https://www.curseforge.com/download/app',
    sizeHint: '74 MB',
    tags: ['Mods', 'Addons'],
    registryMatch: /curseforge/i,
    checkPaths: [],
  },
  {
    id: 'heroic-launcher',
    section: 'launchers',
    name: 'Heroic Games Launcher',
    vendor: 'Heroic Team',
    iconUrl: iconFromDomain('heroicgameslauncher.com'),
    description: 'Alternativa open-source ultraligera para descargar y jugar tu biblioteca de Epic Games, GOG y Amazon.',
    wingetId: 'HeroicGamesLauncher.HeroicGamesLauncher',
    officialUrl: 'https://heroicgameslauncher.com/',
    downloadUrl: 'https://github.com/Heroic-Games-Launcher/HeroicGamesLauncher/releases',
    sizeHint: '115 MB',
    tags: ['Epic / GOG', 'Open Source'],
    registryMatch: /heroic/i,
    checkPaths: [],
  },
  {
    id: 'playnite',
    section: 'launchers',
    name: 'Playnite',
    vendor: 'Josef Nemec',
    iconUrl: iconFromDomain('playnite.link'),
    description: 'Gestor open source que unifica Steam, Epic, GOG, EA y emuladores en una sola biblioteca limpia.',
    wingetId: 'Playnite.Playnite',
    officialUrl: 'https://playnite.link/',
    downloadUrl: 'https://playnite.link/',
    sizeHint: '38 MB',
    tags: ['Unificador', 'Open Source'],
    registryMatch: /playnite/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Playnite', 'Playnite.DesktopApp.exe')],
  },
  {
    id: 'itch-app',
    section: 'launchers',
    name: 'itch.io App',
    vendor: 'itch corp',
    iconUrl: iconFromDomain('itch.io'),
    description: 'Cliente oficial para descubrir, instalar y actualizar juegos indie y proyectos de game jams.',
    wingetId: 'ItchIo.Itch',
    officialUrl: 'https://itch.io/app',
    downloadUrl: 'https://itch.io/app',
    sizeHint: '65 MB',
    tags: ['Indie', 'Open Source'],
    registryMatch: /\bitch\b/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'itch', 'itch.exe')],
  },
  {
    id: 'moonlight',
    section: 'launchers',
    name: 'Moonlight',
    vendor: 'Moonlight Team',
    iconUrl: iconFromDomain('moonlight-stream.org'),
    description: 'Streaming local de juegos con latencia casi cero (4K 120 FPS HDR) compatible con Sunshine.',
    wingetId: 'MoonlightGameStreamingProject.Moonlight',
    officialUrl: 'https://moonlight-stream.org/',
    downloadUrl: 'https://github.com/moonlight-stream/moonlight-qt/releases',
    sizeHint: '48 MB',
    tags: ['Remote Play', 'Open Source'],
    registryMatch: /moonlight/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Moonlight Game Streaming', 'Moonlight.exe')],
  },

  // =========================================================================
  // NAVEGADORES (12)
  // =========================================================================
  {
    id: 'brave',
    section: 'navegadores',
    name: 'Brave',
    vendor: 'Brave Software',
    iconUrl: iconFromDomain('brave.com'),
    description: 'Navegador rápido basado en Chromium con bloqueo nativo de anuncios y rastreadores sin extensiones extra.',
    recommended: true,
    recommendedLabel: 'Recomendado',
    wingetId: 'Brave.Brave',
    officialUrl: 'https://brave.com/',
    downloadUrl: 'https://laptop-updates.brave.com/latest/winx64',
    sizeHint: '110 MB',
    tags: ['Privacidad', 'Rápido'],
    registryMatch: /^brave$/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      path.join(LOCAL_APPDATA, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    ],
  },
  {
    id: 'chrome',
    section: 'navegadores',
    name: 'Google Chrome',
    vendor: 'Google',
    iconUrl: iconFromDomain('google.com'),
    description: 'Navegador estándar con sincronización directa con cuenta de Google y amplia compatibilidad web.',
    wingetId: 'Google.Chrome',
    officialUrl: 'https://www.google.com/chrome/',
    downloadUrl: 'https://dl.google.com/chrome/install/latest/chrome_installer.exe',
    sizeHint: '1.6 MB (Online)',
    tags: ['Chromium', 'Sync'],
    registryMatch: /google chrome/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(PROGRAM_FILES_X86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(LOCAL_APPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ],
  },
  {
    id: 'firefox',
    section: 'navegadores',
    name: 'Mozilla Firefox',
    vendor: 'Mozilla',
    iconUrl: iconFromDomain('mozilla.org'),
    description: 'Navegador independiente con motor Gecko, enfoque en privacidad, contenedores y excelente gestión de memoria.',
    wingetId: 'Mozilla.Firefox',
    officialUrl: 'https://www.mozilla.org/firefox/',
    downloadUrl: 'https://download.mozilla.org/?product=firefox-latest-ssl&os=win64&lang=es-ES',
    sizeHint: '64 MB',
    tags: ['Open Source', 'Gecko'],
    registryMatch: /mozilla firefox/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'Mozilla Firefox', 'firefox.exe'),
      path.join(PROGRAM_FILES_X86, 'Mozilla Firefox', 'firefox.exe'),
    ],
  },
  {
    id: 'opera',
    section: 'navegadores',
    name: 'Opera',
    vendor: 'Opera',
    iconUrl: iconFromDomain('opera.com'),
    description: 'Navegador con barra lateral integrada, espacios de trabajo y herramientas integradas de productividad.',
    wingetId: 'Opera.Opera',
    officialUrl: 'https://www.opera.com/',
    downloadUrl: 'https://www.opera.com/computer/thanks?ni=stable&os=windows',
    sizeHint: '95 MB',
    tags: ['Workspaces', 'Barra lateral'],
    registryMatch: /opera stable/i,
    checkPaths: [
      path.join(LOCAL_APPDATA, 'Programs', 'Opera', 'opera.exe'),
      path.join(PROGRAM_FILES, 'Opera', 'opera.exe'),
    ],
  },
  {
    id: 'opera-gx',
    section: 'navegadores',
    name: 'Opera GX',
    vendor: 'Opera',
    iconUrl: iconFromDomain('opera.com'),
    description: 'Versión enfocada en gaming con limitadores de RAM, CPU y red para jugar sin cerrar tus pestañas.',
    wingetId: 'Opera.OperaGX',
    officialUrl: 'https://www.opera.com/gx',
    downloadUrl: 'https://www.opera.com/gx',
    sizeHint: '98 MB',
    tags: ['Gaming', 'Limitador RAM'],
    registryMatch: /opera gx/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'Opera GX', 'opera.exe')],
  },
  {
    id: 'zen-browser',
    section: 'navegadores',
    name: 'Zen Browser',
    vendor: 'Zen Team',
    iconUrl: iconFromDomain('zen-browser.app'),
    description: 'Navegador minimalista open source basado en Firefox con pestañas verticales, vista dividida y estética limpia.',
    wingetId: 'Zen-Team.Zen-Browser',
    officialUrl: 'https://zen-browser.app/',
    downloadUrl: 'https://zen-browser.app/download/',
    sizeHint: '72 MB',
    tags: ['Minimalista', 'Open Source'],
    registryMatch: /zen browser/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Zen Browser', 'zen.exe')],
  },
  {
    id: 'vivaldi',
    section: 'navegadores',
    name: 'Vivaldi',
    vendor: 'Vivaldi Technologies',
    iconUrl: iconFromDomain('vivaldi.com'),
    description: 'Navegador personalizable para usuarios avanzados con mosaico de pestañas, notas y cero telemetría invasiva.',
    wingetId: 'Vivaldi.Vivaldi',
    officialUrl: 'https://vivaldi.com/',
    downloadUrl: 'https://vivaldi.com/download/',
    sizeHint: '105 MB',
    tags: ['Productividad', 'Split View'],
    registryMatch: /^vivaldi/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Vivaldi', 'Application', 'vivaldi.exe')],
  },
  {
    id: 'floorp',
    section: 'navegadores',
    name: 'Floorp',
    vendor: 'Ablaze',
    iconUrl: iconFromDomain('floorp.app'),
    description: 'Navegador japonés basado en Firefox ESR con espacios de trabajo, barra lateral y alto enfoque en privacidad.',
    wingetId: 'Ablaze.Floorp',
    officialUrl: 'https://floorp.app/',
    downloadUrl: 'https://floorp.app/download',
    sizeHint: '76 MB',
    tags: ['Firefox Fork', 'Workspaces'],
    registryMatch: /floorp/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Ablaze Floorp', 'floorp.exe')],
  },
  {
    id: 'librewolf',
    section: 'navegadores',
    name: 'LibreWolf',
    vendor: 'LibreWolf Community',
    iconUrl: iconFromDomain('librewolf.net'),
    description: 'Fork endurecido de Firefox sin telemetría, con uBlock Origin preinstalado y máxima protección anti-rastreo.',
    wingetId: 'LibreWolf.LibreWolf',
    officialUrl: 'https://librewolf.net/',
    downloadUrl: 'https://librewolf.net/installation/windows/',
    sizeHint: '74 MB',
    tags: ['Privacidad máxima', 'Open Source'],
    registryMatch: /librewolf/i,
    checkPaths: [path.join(PROGRAM_FILES, 'LibreWolf', 'librewolf.exe')],
  },
  {
    id: 'waterfox',
    section: 'navegadores',
    name: 'Waterfox',
    vendor: 'Waterfox',
    iconUrl: iconFromDomain('waterfox.net'),
    description: 'Navegador rápido basado en Gecko optimizado para 64 bits con equilibrio entre privacidad y compatibilidad.',
    wingetId: 'Waterfox.Waterfox',
    officialUrl: 'https://www.waterfox.net/',
    downloadUrl: 'https://www.waterfox.net/download/',
    sizeHint: '70 MB',
    tags: ['Gecko', 'Privacidad'],
    registryMatch: /waterfox/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Waterfox', 'waterfox.exe')],
  },
  {
    id: 'tor-browser',
    section: 'navegadores',
    name: 'Tor Browser',
    vendor: 'The Tor Project',
    iconUrl: iconFromDomain('torproject.org'),
    description: 'Navegación anónima a través de la red Tor con aislamiento por sitio y protección avanzada contra fingerprinting.',
    wingetId: 'TorProject.TorBrowser',
    officialUrl: 'https://www.torproject.org/',
    downloadUrl: 'https://www.torproject.org/download/',
    sizeHint: '108 MB',
    tags: ['Anonimato', 'Open Source'],
    registryMatch: /tor browser/i,
    checkPaths: [],
  },
  {
    id: 'edge',
    section: 'navegadores',
    name: 'Microsoft Edge',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('microsoft.com'),
    description: 'Navegador nativo de Windows optimizado en eficiencia energética con pestañas verticales y lector PDF.',
    wingetId: 'Microsoft.Edge',
    officialUrl: 'https://www.microsoft.com/edge',
    downloadUrl: 'https://www.microsoft.com/edge',
    sizeHint: 'Incluido / Online',
    tags: ['Nativo', 'Eficiencia'],
    registryMatch: /microsoft edge$/i,
    checkPaths: [path.join(PROGRAM_FILES_X86, 'Microsoft', 'Edge', 'Application', 'msedge.exe')],
  },

  // =========================================================================
  // COMPRESORES / UTILIDADES (18)
  // =========================================================================
  {
    id: 'winrar',
    kinds: ['archivos'],
    section: 'utilidades',
    name: 'WinRAR',
    vendor: 'RARLAB',
    iconUrl: iconFromDomain('win-rar.com'),
    description: 'Compresor y descompresor clásico compatible con RAR, ZIP, 7Z, ISO y archivos divididos en partes.',
    wingetId: 'RARLab.WinRAR',
    officialUrl: 'https://www.win-rar.com/',
    downloadUrl: 'https://www.win-rar.com/postdownload.html?&L=6',
    sizeHint: '3.8 MB',
    tags: ['Compresor', 'RAR / ZIP'],
    registryMatch: /winrar/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'WinRAR', 'WinRAR.exe'),
      path.join(PROGRAM_FILES_X86, 'WinRAR', 'WinRAR.exe'),
    ],
  },
  {
    id: '7zip',
    kinds: ['archivos'],
    section: 'utilidades',
    name: '7-Zip',
    vendor: 'Igor Pavlov',
    iconUrl: iconFromDomain('7-zip.org'),
    description: 'Archivador gratuito y de código abierto con máxima compresión 7z, ligero y libre de anuncios.',
    recommended: true,
    recommendedLabel: 'Esencial',
    wingetId: '7zip.7zip',
    officialUrl: 'https://www.7-zip.org/',
    downloadUrl: 'https://www.7-zip.org/download.html',
    sizeHint: '1.6 MB',
    tags: ['Open Source', 'Compresor'],
    registryMatch: /7-zip/i,
    checkPaths: [
      path.join(PROGRAM_FILES, '7-Zip', '7zFM.exe'),
      path.join(PROGRAM_FILES_X86, '7-Zip', '7zFM.exe'),
    ],
  },
  {
    id: 'nanazip',
    kinds: ['archivos'],
    section: 'utilidades',
    name: 'NanaZip',
    vendor: 'M2-Team',
    iconUrl: iconFromDomain('github.com'),
    description: 'Evolución moderna de 7-Zip diseñada para Windows 11 con menú contextual nativo y modo oscuro real.',
    recommended: true,
    recommendedLabel: 'Windows 11',
    wingetId: 'M2Team.NanaZip',
    officialUrl: 'https://github.com/M2Team/NanaZip',
    downloadUrl: 'https://github.com/M2Team/NanaZip/releases',
    sizeHint: '14 MB',
    tags: ['Compresor', 'Menú W11'],
    appxMatch: /NanaZip/i,
    registryMatch: /nanazip/i,
    checkPaths: [],
  },
  {
    id: 'peazip',
    kinds: ['archivos'],
    section: 'utilidades',
    name: 'PeaZip',
    vendor: 'Giorgio Tani',
    iconUrl: iconFromDomain('peazip.github.io'),
    description: 'Compresor open source compatible con más de 200 formatos (RAR, 7Z, TAR, ZSTD) y cifrado autenticado.',
    wingetId: 'Giorgiotani.Peazip',
    officialUrl: 'https://peazip.github.io/',
    downloadUrl: 'https://peazip.github.io/',
    sizeHint: '13 MB',
    tags: ['Compresor', 'Open Source'],
    registryMatch: /peazip/i,
    checkPaths: [path.join(PROGRAM_FILES, 'PeaZip', 'peazip.exe')],
  },
  {
    id: 'bandizip',
    kinds: ['archivos'],
    section: 'utilidades',
    name: 'Bandizip',
    vendor: 'Bandisoft',
    iconUrl: iconFromDomain('bandisoft.com'),
    description: 'Compresor ultrarrápido multinúcleo con vista previa inteligente y extracción automática anti-desorden.',
    wingetId: 'Bandisoft.Bandizip',
    officialUrl: 'https://www.bandisoft.com/bandizip/',
    downloadUrl: 'https://www.bandisoft.com/bandizip/',
    sizeHint: '7.5 MB',
    tags: ['Compresor', 'Multinúcleo'],
    registryMatch: /bandizip/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Bandizip', 'Bandizip.exe')],
  },
  {
    id: 'vcredist',
    section: 'utilidades',
    name: 'Visual C++ Redistributable',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('microsoft.com'),
    description: 'Librerías oficiales de ejecución C++ (2015–2022 x64) indispensables para juegos, launchers y apps tras formatear.',
    wingetId: 'Microsoft.VCRedist.2015+.x64',
    officialUrl: 'https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist',
    downloadUrl: 'https://aka.ms/vs/17/release/vc_redist.x64.exe',
    sizeHint: '24 MB',
    tags: ['Runtime', 'Esencial'],
    registryMatch: /Visual C\+\+ 2015-2022 Redistributable \(x64\)/i,
    checkPaths: ['C:\\Windows\\System32\\vcruntime140_1.dll'],
  },
  // ---------- Runtimes: sin ellos muchos juegos y apps no abren tras formatear
  {
    id: 'vcredist-x86',
    section: 'utilidades',
    name: 'Visual C++ Redistributable (x86)',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('microsoft.com'),
    description: 'Versión de 32 bits de las librerías C++ 2015–2022. Muchos juegos y launchers de 32 bits la necesitan aunque tu Windows sea de 64 bits.',
    wingetId: 'Microsoft.VCRedist.2015+.x86',
    officialUrl: 'https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist',
    downloadUrl: 'https://aka.ms/vs/17/release/vc_redist.x86.exe',
    sizeHint: '13 MB',
    tags: ['Runtime', 'Juegos'],
    registryMatch: /Visual C\+\+ 2015-2022 Redistributable \(x86\)/i,
    checkPaths: ['C:\\Windows\\SysWOW64\\vcruntime140.dll'],
  },
  {
    id: 'vcredist-2013',
    section: 'utilidades',
    name: 'Visual C++ 2013 Redistributable',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('microsoft.com'),
    description: 'Librerías C++ 2013 que todavía piden juegos y programas más antiguos (error «falta MSVCR120.dll»).',
    wingetId: 'Microsoft.VCRedist.2013.x64',
    officialUrl: 'https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist',
    sizeHint: '7 MB',
    tags: ['Runtime', 'Juegos'],
    registryMatch: /Visual C\+\+ 2013 Redistributable \(x64\)/i,
    checkPaths: ['C:\\Windows\\System32\\msvcr120.dll'],
  },
  {
    id: 'directx-legacy',
    section: 'utilidades',
    name: 'DirectX End-User Runtime (junio 2010)',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('microsoft.com'),
    description: 'Componentes de DirectX 9/10/11 que Windows no trae de serie. Arregla errores como «falta d3dx9_43.dll» o «XINPUT1_3.dll» en juegos clásicos.',
    wingetId: 'Microsoft.DirectX',
    officialUrl: 'https://www.microsoft.com/download/details.aspx?id=35',
    sizeHint: '95 MB',
    tags: ['Runtime', 'Juegos'],
    checkPaths: ['C:\\Windows\\System32\\d3dx9_43.dll'],
  },
  {
    id: 'dotnet-desktop-8',
    section: 'utilidades',
    name: '.NET Desktop Runtime 8',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('dotnet.microsoft.com'),
    description: 'Necesario para muchas apps modernas de Windows (herramientas de RGB, launchers, mods). Versión con soporte extendido (LTS).',
    wingetId: 'Microsoft.DotNet.DesktopRuntime.8',
    officialUrl: 'https://dotnet.microsoft.com/download/dotnet/8.0',
    sizeHint: '55 MB',
    tags: ['Runtime'],
    registryMatch: /Microsoft Windows Desktop Runtime - 8\./i,
  },
  {
    id: 'dotnet-desktop-9',
    section: 'utilidades',
    name: '.NET Desktop Runtime 9',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('dotnet.microsoft.com'),
    description: 'Versión más reciente del runtime de escritorio de .NET para las apps que ya la piden.',
    wingetId: 'Microsoft.DotNet.DesktopRuntime.9',
    officialUrl: 'https://dotnet.microsoft.com/download/dotnet/9.0',
    sizeHint: '55 MB',
    tags: ['Runtime'],
    registryMatch: /Microsoft Windows Desktop Runtime - 9\./i,
  },
  {
    id: 'xna-redist',
    section: 'utilidades',
    name: 'XNA Framework 4.0',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('microsoft.com'),
    description: 'Lo necesitan juegos indie hechos con XNA, como Terraria.',
    wingetId: 'Microsoft.XNARedist',
    officialUrl: 'https://www.microsoft.com/download/details.aspx?id=20914',
    sizeHint: '7 MB',
    tags: ['Runtime', 'Juegos'],
    registryMatch: /XNA Framework Redistributable 4\.0/i,
  },
  {
    id: 'java-temurin-21',
    section: 'utilidades',
    name: 'Java 21 (Eclipse Temurin JRE)',
    vendor: 'Eclipse Adoptium',
    iconUrl: iconFromDomain('adoptium.net'),
    description: 'Java gratuito y de código abierto para Minecraft Java, servidores y apps que lo necesitan, sin el instalador de Oracle.',
    wingetId: 'EclipseAdoptium.Temurin.21.JRE',
    officialUrl: 'https://adoptium.net/',
    sizeHint: '45 MB',
    tags: ['Runtime'],
    registryMatch: /Eclipse Temurin JRE .*21/i,
  },
  {
    id: 'vlc',
    kinds: ['video', 'audio'],
    section: 'utilidades',
    name: 'VLC Media Player',
    vendor: 'VideoLAN',
    iconUrl: iconFromDomain('videolan.org'),
    description: 'Reproductor multimedia universal y gratuito que abre prácticamente cualquier formato de video o audio sin códecs extra.',
    wingetId: 'VideoLAN.VLC',
    officialUrl: 'https://www.videolan.org/vlc/',
    downloadUrl: 'https://www.videolan.org/vlc/download-windows.html',
    sizeHint: '43 MB',
    tags: ['Multimedia', 'Open Source'],
    registryMatch: /vlc media player/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'VideoLAN', 'VLC', 'vlc.exe'),
      path.join(PROGRAM_FILES_X86, 'VideoLAN', 'VLC', 'vlc.exe'),
    ],
  },
  {
    id: 'everything',
    section: 'utilidades',
    name: 'Everything',
    vendor: 'voidtools',
    iconUrl: iconFromDomain('voidtools.com'),
    description: 'Buscador instantáneo de archivos y carpetas en Windows por nombre, muchísimo más rápido que la búsqueda nativa.',
    wingetId: 'voidtools.Everything',
    officialUrl: 'https://www.voidtools.com/',
    downloadUrl: 'https://www.voidtools.com/downloads/',
    sizeHint: '1.8 MB',
    tags: ['Productividad', 'Ligero'],
    registryMatch: /^everything/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'Everything', 'Everything.exe'),
      path.join(PROGRAM_FILES_X86, 'Everything', 'Everything.exe'),
    ],
  },
  {
    id: 'notepadpp',
    section: 'utilidades',
    name: 'Notepad++',
    vendor: 'Don Ho',
    iconUrl: iconFromDomain('notepad-plus-plus.org'),
    description: 'Editor de texto y código ultrarrápido para revisar logs, configuraciones .ini/.json y scripts sin sobrecarga.',
    wingetId: 'Notepad++.Notepad++',
    officialUrl: 'https://notepad-plus-plus.org/',
    downloadUrl: 'https://notepad-plus-plus.org/downloads/',
    sizeHint: '4.6 MB',
    tags: ['Editor', 'Open Source'],
    registryMatch: /notepad\+\+/i,
    checkPaths: [
      path.join(PROGRAM_FILES, 'Notepad++', 'notepad++.exe'),
      path.join(PROGRAM_FILES_X86, 'Notepad++', 'notepad++.exe'),
    ],
  },
  {
    id: 'localsend',
    section: 'utilidades',
    name: 'LocalSend',
    vendor: 'LocalSend',
    iconUrl: iconFromDomain('localsend.org'),
    description: 'Alternativa open-source a AirDrop: envía archivos al instante por Wi-Fi entre PC, iPhone, Android y Mac.',
    wingetId: 'LocalSend.LocalSend',
    officialUrl: 'https://localsend.org/',
    downloadUrl: 'https://localsend.org/download',
    sizeHint: '19 MB',
    tags: ['AirDrop PC', 'Open Source'],
    registryMatch: /localsend/i,
    checkPaths: [path.join(PROGRAM_FILES, 'LocalSend', 'localsend_app.exe')],
  },
  {
    id: 'sumatrapdf',
    section: 'utilidades',
    name: 'SumatraPDF',
    vendor: 'Krzysztof Kowalczyk',
    iconUrl: iconFromDomain('sumatrapdfreader.org'),
    description: 'Lector PDF, EPUB y CBZ instantáneo y minimalista que abre documentos grandes en milisegundos.',
    wingetId: 'SumatraPDF.SumatraPDF',
    officialUrl: 'https://www.sumatrapdfreader.org/',
    downloadUrl: 'https://www.sumatrapdfreader.org/download-free-pdf-viewer',
    sizeHint: '8 MB',
    tags: ['PDF', 'Ultraligero'],
    registryMatch: /sumatrapdf/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'SumatraPDF', 'SumatraPDF.exe')],
  },
  {
    id: 'qbittorrent',
    section: 'utilidades',
    name: 'qBittorrent',
    vendor: 'qBittorrent Project',
    iconUrl: iconFromDomain('qbittorrent.org'),
    description: 'Cliente BitTorrent open-source limpio, rápido y completamente libre de anuncios o software publicitario.',
    wingetId: 'qBittorrent.qBittorrent',
    officialUrl: 'https://www.qbittorrent.org/',
    downloadUrl: 'https://www.qbittorrent.org/download',
    sizeHint: '36 MB',
    tags: ['Descargas', 'Open Source'],
    registryMatch: /qbittorrent/i,
    checkPaths: [path.join(PROGRAM_FILES, 'qBittorrent', 'qbittorrent.exe')],
  },
  {
    id: 'bitwarden',
    section: 'utilidades',
    name: 'Bitwarden',
    vendor: 'Bitwarden Inc.',
    iconUrl: iconFromDomain('bitwarden.com'),
    description: 'Gestor de contraseñas open-source cifrado de extremo a extremo con sincronización multiplataforma.',
    wingetId: 'Bitwarden.Bitwarden',
    officialUrl: 'https://bitwarden.com/',
    downloadUrl: 'https://bitwarden.com/download/',
    sizeHint: '95 MB',
    tags: ['Seguridad', 'Open Source'],
    registryMatch: /bitwarden/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'Bitwarden', 'Bitwarden.exe')],
  },
  {
    id: 'keepassxc',
    section: 'utilidades',
    name: 'KeePassXC',
    vendor: 'KeePassXC Team',
    iconUrl: iconFromDomain('keepassxc.org'),
    description: 'Bóveda local offline de contraseñas cifrada con AES-256 y Argon2 sin depender de servidores externos.',
    wingetId: 'KeePassXCTeam.KeePassXC',
    officialUrl: 'https://keepassxc.org/',
    downloadUrl: 'https://keepassxc.org/download/',
    sizeHint: '28 MB',
    tags: ['Seguridad Offline', 'Open Source'],
    registryMatch: /keepassxc/i,
    checkPaths: [path.join(PROGRAM_FILES, 'KeePassXC', 'KeePassXC.exe')],
  },
  {
    id: 'rustdesk',
    section: 'utilidades',
    name: 'RustDesk',
    vendor: 'RustDesk',
    iconUrl: iconFromDomain('rustdesk.com'),
    description: 'Escritorio remoto open-source de baja latencia (alternativa limpia a TeamViewer/AnyDesk) con soporte self-hosted.',
    wingetId: 'RustDesk.RustDesk',
    officialUrl: 'https://rustdesk.com/',
    downloadUrl: 'https://github.com/rustdesk/rustdesk/releases',
    sizeHint: '21 MB',
    tags: ['Remoto', 'Open Source'],
    registryMatch: /rustdesk/i,
    checkPaths: [path.join(PROGRAM_FILES, 'RustDesk', 'rustdesk.exe')],
  },
  {
    id: 'audacity',
    kinds: ['audio'],
    section: 'utilidades',
    name: 'Audacity',
    vendor: 'Muse Group',
    iconUrl: iconFromDomain('audacityteam.org'),
    description: 'Editor y grabador de audio multipista gratuito y open-source para podcasts, limpieza de voz y efectos.',
    wingetId: 'Audacity.Audacity',
    officialUrl: 'https://www.audacityteam.org/',
    downloadUrl: 'https://www.audacityteam.org/download/',
    sizeHint: '19 MB',
    tags: ['Audio', 'Open Source'],
    registryMatch: /audacity/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Audacity', 'Audacity.exe')],
  },
  {
    id: 'handbrake',
    kinds: ['video'],
    section: 'utilidades',
    name: 'HandBrake',
    vendor: 'HandBrake Team',
    iconUrl: iconFromDomain('handbrake.fr'),
    description: 'Transcodificador de video open-source con aceleración por hardware NVENC/AV1 para comprimir videos sin perder calidad.',
    wingetId: 'HandBrake.HandBrake',
    officialUrl: 'https://handbrake.fr/',
    downloadUrl: 'https://handbrake.fr/downloads.php',
    sizeHint: '25 MB',
    tags: ['Video', 'NVENC / AV1'],
    registryMatch: /handbrake/i,
    checkPaths: [path.join(PROGRAM_FILES, 'HandBrake', 'HandBrake.exe')],
  },
  {
    id: 'blender',
    section: 'utilidades',
    name: 'Blender',
    vendor: 'Blender Foundation',
    iconUrl: iconFromDomain('blender.org'),
    description: 'Suite profesional 3D gratuita y open-source para modelado, animación, VFX y render acelerado por GPU.',
    wingetId: 'BlenderFoundation.Blender',
    officialUrl: 'https://www.blender.org/',
    downloadUrl: 'https://www.blender.org/download/',
    sizeHint: '330 MB',
    tags: ['3D / Creativo', 'Open Source'],
    registryMatch: /^blender/i,
    checkPaths: [],
  },

  // =========================================================================
  // PROGRAMADORES / DEVELOPERS (28)
  // =========================================================================
  {
    id: 'vscode',
    section: 'dev',
    subCategory: 'ide',
    name: 'Visual Studio Code',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('code.visualstudio.com'),
    description: 'Editor estándar de la industria con Live Share para codeo en vivo, terminal integrada y ecosistema masivo.',
    recommended: true,
    recommendedLabel: 'Esencial Dev',
    wingetId: 'Microsoft.VisualStudioCode',
    officialUrl: 'https://code.visualstudio.com/',
    downloadUrl: 'https://code.visualstudio.com/sha/download?build=stable&os=win32-x64-user',
    sizeHint: '98 MB',
    tags: ['IDE', 'Live Share'],
    registryMatch: /visual studio code/i,
    cliCommand: 'code',
    checkPaths: [
      path.join(LOCAL_APPDATA, 'Programs', 'Microsoft VS Code', 'Code.exe'),
      path.join(PROGRAM_FILES, 'Microsoft VS Code', 'Code.exe'),
    ],
  },
  {
    id: 'cursor',
    section: 'dev',
    subCategory: 'ai',
    name: 'Cursor',
    vendor: 'Anysphere',
    iconUrl: iconFromDomain('cursor.com'),
    description: 'Editor basado en VS Code con IA nativa para autocompletado multi-archivo, chat contextual y refactorización.',
    recommended: true,
    recommendedLabel: 'IA Dev',
    wingetId: 'Anysphere.Cursor',
    officialUrl: 'https://www.cursor.com/',
    downloadUrl: 'https://www.cursor.com/downloads',
    sizeHint: '115 MB',
    tags: ['IA para programar', 'Editor'],
    registryMatch: /^cursor/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'cursor', 'Cursor.exe')],
  },
  {
    id: 'windsurf',
    section: 'dev',
    subCategory: 'ai',
    name: 'Windsurf',
    vendor: 'Codeium',
    iconUrl: iconFromDomain('windsurf.com'),
    description: 'IDE agéntico con flujo asistido por IA para programar, depurar y navegar repositorios grandes.',
    wingetId: 'Codeium.Windsurf',
    officialUrl: 'https://windsurf.com/',
    downloadUrl: 'https://windsurf.com/download',
    sizeHint: '120 MB',
    tags: ['IA para programar', 'IDE'],
    registryMatch: /windsurf/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'Windsurf', 'Windsurf.exe')],
  },
  {
    id: 'claude-desktop',
    section: 'dev',
    subCategory: 'ai',
    name: 'Claude Desktop',
    vendor: 'Anthropic',
    iconUrl: iconFromDomain('claude.ai'),
    description: 'Aplicación de escritorio de Claude con soporte MCP para arquitectura de software, análisis de código y tareas dev.',
    wingetId: 'Anthropic.Claude',
    officialUrl: 'https://claude.ai/download',
    downloadUrl: 'https://claude.ai/download',
    sizeHint: '88 MB',
    tags: ['IA para programar', 'MCP'],
    registryMatch: /^claude/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'AnthropicClaude', 'claude.exe')],
  },
  {
    id: 'ollama',
    section: 'dev',
    subCategory: 'ai',
    name: 'Ollama',
    vendor: 'Ollama',
    iconUrl: iconFromDomain('ollama.com'),
    description: 'Ejecuta modelos de IA open-source localmente en tu GPU (Qwen Coder, DeepSeek, Llama) sin depender de la nube.',
    wingetId: 'Ollama.Ollama',
    officialUrl: 'https://ollama.com/',
    downloadUrl: 'https://ollama.com/download/OllamaSetup.exe',
    sizeHint: '740 MB',
    tags: ['IA Local GPU', 'CLI'],
    registryMatch: /ollama/i,
    cliCommand: 'ollama',
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'Ollama', 'ollama app.exe')],
  },
  {
    id: 'lm-studio',
    section: 'dev',
    subCategory: 'ai',
    name: 'LM Studio',
    vendor: 'Element Labs',
    iconUrl: iconFromDomain('lmstudio.ai'),
    description: 'Interfaz gráfica limpia para descargar, probar y servir LLMs locales compatibles con OpenAI API usando tu GPU.',
    wingetId: 'ElementLabs.LMStudio',
    officialUrl: 'https://lmstudio.ai/',
    downloadUrl: 'https://lmstudio.ai/',
    sizeHint: '450 MB',
    tags: ['IA Local GPU', 'GUI'],
    registryMatch: /lm studio/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'LM-Studio', 'LM Studio.exe')],
  },
  {
    id: 'jan-ai',
    section: 'dev',
    subCategory: 'ai',
    name: 'Jan',
    vendor: 'Jan.ai',
    iconUrl: iconFromDomain('jan.ai'),
    description: 'Alternativa open-source 100% offline a ChatGPT que corre modelos de código localmente con interfaz minimalista.',
    wingetId: 'Jan.Jan',
    officialUrl: 'https://jan.ai/',
    downloadUrl: 'https://jan.ai/',
    sizeHint: '140 MB',
    tags: ['IA Offline', 'Open Source'],
    registryMatch: /^jan$/i,
    checkPaths: [],
  },
  {
    id: 'zed',
    section: 'dev',
    subCategory: 'ide',
    name: 'Zed',
    vendor: 'Zed Industries',
    iconUrl: iconFromDomain('zed.dev'),
    description: 'Editor escrito en Rust con aceleración GPU, velocidad extrema, IA integrada y programación colaborativa en vivo.',
    wingetId: 'ZedIndustries.Zed',
    officialUrl: 'https://zed.dev/',
    downloadUrl: 'https://zed.dev/download',
    sizeHint: '48 MB',
    tags: ['Rust', 'Codeo en vivo'],
    registryMatch: /^zed/i,
    checkPaths: [],
  },
  {
    id: 'neovim',
    section: 'dev',
    subCategory: 'ide',
    name: 'Neovim',
    vendor: 'Neovim',
    iconUrl: iconFromDomain('neovim.io'),
    description: 'Editor modal extensible en Lua de latencia mínima para flujos ultrarrápidos en terminal.',
    wingetId: 'Neovim.Neovim',
    officialUrl: 'https://neovim.io/',
    downloadUrl: 'https://github.com/neovim/neovim/releases',
    sizeHint: '14 MB',
    tags: ['Terminal', 'Lua'],
    registryMatch: /neovim/i,
    cliCommand: 'nvim',
    checkPaths: [path.join(PROGRAM_FILES, 'Neovim', 'bin', 'nvim.exe')],
  },
  {
    id: 'sublime-text',
    section: 'dev',
    subCategory: 'ide',
    name: 'Sublime Text 4',
    vendor: 'Sublime HQ',
    iconUrl: iconFromDomain('sublimetext.com'),
    description: 'Editor de código nativo instantáneo ideal para abrir archivos enormes y edición multicursor veloz.',
    wingetId: 'SublimeHQ.SublimeText.4',
    officialUrl: 'https://www.sublimetext.com/',
    downloadUrl: 'https://www.sublimetext.com/download',
    sizeHint: '22 MB',
    tags: ['Editor', 'Ultrarrápido'],
    registryMatch: /sublime text/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Sublime Text', 'sublime_text.exe')],
  },
  {
    id: 'jetbrains-toolbox',
    section: 'dev',
    subCategory: 'ide',
    name: 'JetBrains Toolbox',
    vendor: 'JetBrains',
    iconUrl: iconFromDomain('jetbrains.com'),
    description: 'Gestor oficial para instalar y actualizar WebStorm, PyCharm, IntelliJ IDEA, Rider y DataGrip.',
    wingetId: 'JetBrains.Toolbox',
    officialUrl: 'https://www.jetbrains.com/toolbox-app/',
    downloadUrl: 'https://www.jetbrains.com/toolbox-app/',
    sizeHint: '92 MB',
    tags: ['IDEs Pro', 'Gestor'],
    registryMatch: /jetbrains toolbox/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'JetBrains', 'Toolbox', 'bin', 'jetbrains-toolbox.exe')],
  },
  {
    id: 'visual-studio-community',
    section: 'dev',
    subCategory: 'ide',
    name: 'Visual Studio Community',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('visualstudio.microsoft.com'),
    description: 'IDE completo para C#, .NET, C++, videojuegos con Unreal/Unity y desarrollo nativo de Windows.',
    wingetId: 'Microsoft.VisualStudio.2022.Community',
    officialUrl: 'https://visualstudio.microsoft.com/',
    downloadUrl: 'https://visualstudio.microsoft.com/downloads/',
    sizeHint: 'Instalador Online',
    tags: ['.NET / C++', 'IDE'],
    registryMatch: /visual studio community/i,
    checkPaths: [],
  },
  {
    id: 'android-studio',
    section: 'dev',
    subCategory: 'ide',
    name: 'Android Studio',
    vendor: 'Google',
    iconUrl: iconFromDomain('developer.android.com'),
    description: 'IDE oficial para desarrollo Android, Kotlin, Jetpack Compose, Flutter y emuladores móviles.',
    wingetId: 'Google.AndroidStudio',
    officialUrl: 'https://developer.android.com/studio',
    downloadUrl: 'https://developer.android.com/studio',
    sizeHint: '1.1 GB',
    tags: ['Android', 'Kotlin / Flutter'],
    registryMatch: /android studio/i,
    checkPaths: [path.join(PROGRAM_FILES, 'Android', 'Android Studio', 'bin', 'studio64.exe')],
  },
  {
    id: 'git',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Git',
    vendor: 'Git SCM',
    iconUrl: iconFromDomain('git-scm.com'),
    description: 'Control de versiones estándar con Git Bash para flujos de trabajo profesionales, ramas y despliegues.',
    wingetId: 'Git.Git',
    officialUrl: 'https://git-scm.com/',
    downloadUrl: 'https://git-scm.com/download/win',
    sizeHint: '64 MB',
    tags: ['Control de versiones', 'Esencial'],
    registryMatch: /^git\b/i,
    cliCommand: 'git',
    checkPaths: [path.join(PROGRAM_FILES, 'Git', 'cmd', 'git.exe')],
  },
  {
    id: 'nodejs-lts',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Node.js LTS',
    vendor: 'OpenJS Foundation',
    iconUrl: iconFromDomain('nodejs.org'),
    description: 'Entorno de ejecución JavaScript/TypeScript con npm para desarrollo web, Electron, APIs y tooling moderno.',
    wingetId: 'OpenJS.NodeJS.LTS',
    officialUrl: 'https://nodejs.org/',
    downloadUrl: 'https://nodejs.org/',
    sizeHint: '32 MB',
    tags: ['Runtime', 'JS / TS'],
    registryMatch: /node\.js/i,
    cliCommand: 'node',
    checkPaths: [path.join(PROGRAM_FILES, 'nodejs', 'node.exe')],
  },
  {
    id: 'bun',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Bun',
    vendor: 'Oven',
    iconUrl: iconFromDomain('bun.sh'),
    description: 'Runtime JavaScript/TypeScript ultrarrápido todo-en-uno con bundler, test runner y gestor de paquetes.',
    wingetId: 'Oven-sh.Bun',
    officialUrl: 'https://bun.sh/',
    downloadUrl: 'https://bun.sh/',
    sizeHint: '35 MB',
    tags: ['Runtime rápido', 'JS / TS'],
    registryMatch: /\bbun\b/i,
    cliCommand: 'bun',
    checkPaths: [],
  },
  {
    id: 'python3',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Python 3',
    vendor: 'Python Software Foundation',
    iconUrl: iconFromDomain('python.org'),
    description: 'Lenguaje imprescindible para automatización, backend, ciencia de datos, scripting e inteligencia artificial.',
    wingetId: 'Python.Python.3.12',
    officialUrl: 'https://www.python.org/',
    downloadUrl: 'https://www.python.org/downloads/',
    sizeHint: '26 MB',
    tags: ['Runtime', 'IA / Scripting'],
    registryMatch: /python 3\./i,
    cliCommand: 'python',
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'Python', 'Python312', 'python.exe')],
  },
  {
    id: 'golang',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Go (Golang)',
    vendor: 'Google',
    iconUrl: iconFromDomain('go.dev'),
    description: 'Lenguaje compilado rápido y concurrente para servidores, CLIs, microservicios e infraestructura cloud.',
    wingetId: 'GoLang.Go',
    officialUrl: 'https://go.dev/',
    downloadUrl: 'https://go.dev/dl/',
    sizeHint: '72 MB',
    tags: ['Backend', 'Compilado'],
    registryMatch: /go programming language/i,
    cliCommand: 'go',
    checkPaths: ['C:\\Program Files\\Go\\bin\\go.exe'],
  },
  {
    id: 'rustup',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Rust (rustup)',
    vendor: 'Rust Foundation',
    iconUrl: iconFromDomain('rust-lang.org'),
    description: 'Gestor oficial del toolchain de Rust y Cargo para sistemas de alto rendimiento, Tauri y WebAssembly.',
    wingetId: 'Rustlang.Rustup',
    officialUrl: 'https://rustup.rs/',
    downloadUrl: 'https://rustup.rs/',
    sizeHint: '12 MB',
    tags: ['Sistemas', 'Cargo'],
    cliCommand: 'cargo',
    checkPaths: [],
  },
  {
    id: 'docker-desktop',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Docker Desktop',
    vendor: 'Docker Inc.',
    iconUrl: iconFromDomain('docker.com'),
    description: 'Contenedores aislados con WSL 2 para bases de datos, microservicios y entornos reproducibles sin ensuciar Windows.',
    wingetId: 'Docker.DockerDesktop',
    officialUrl: 'https://www.docker.com/products/docker-desktop/',
    downloadUrl: 'https://desktop.docker.com/win/main/amd64/Docker%20Desktop%20Installer.exe',
    sizeHint: '540 MB',
    tags: ['Contenedores', 'WSL 2'],
    registryMatch: /docker desktop/i,
    cliCommand: 'docker',
    checkPaths: [path.join(PROGRAM_FILES, 'Docker', 'Docker', 'Docker Desktop.exe')],
  },
  {
    id: 'windows-terminal',
    section: 'dev',
    subCategory: 'runtime',
    name: 'Windows Terminal',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('learn.microsoft.com'),
    description: 'Terminal moderna con pestañas, paneles divididos, aceleración por GPU y soporte para PowerShell, Git Bash y WSL.',
    wingetId: 'Microsoft.WindowsTerminal',
    officialUrl: 'https://aka.ms/terminal',
    downloadUrl: 'https://aka.ms/terminal',
    sizeHint: '35 MB',
    tags: ['Terminal', 'Oficial'],
    appxMatch: /Microsoft\.WindowsTerminal/i,
    cliCommand: 'wt',
    checkPaths: [path.join(LOCAL_APPDATA, 'Microsoft', 'WindowsApps', 'wt.exe')],
  },
  {
    id: 'powershell7',
    section: 'dev',
    subCategory: 'runtime',
    name: 'PowerShell 7',
    vendor: 'Microsoft',
    iconUrl: iconFromDomain('learn.microsoft.com'),
    description: 'Versión moderna, multiplataforma y mucho más rápida de PowerShell con autocompletado predictivo.',
    wingetId: 'Microsoft.PowerShell',
    officialUrl: 'https://github.com/PowerShell/PowerShell',
    downloadUrl: 'https://github.com/PowerShell/PowerShell/releases',
    sizeHint: '105 MB',
    tags: ['Shell', 'Scripting'],
    registryMatch: /powershell 7/i,
    cliCommand: 'pwsh',
    checkPaths: [path.join(PROGRAM_FILES, 'PowerShell', '7', 'pwsh.exe')],
  },
  {
    id: 'github-cli',
    section: 'dev',
    subCategory: 'collab',
    name: 'GitHub CLI',
    vendor: 'GitHub',
    iconUrl: iconFromDomain('github.com'),
    description: 'Gestiona PRs, issues, repositorios y autenticación de GitHub directamente desde tu terminal.',
    wingetId: 'GitHub.cli',
    officialUrl: 'https://cli.github.com/',
    downloadUrl: 'https://cli.github.com/',
    sizeHint: '14 MB',
    tags: ['GitHub', 'CLI'],
    registryMatch: /github cli/i,
    cliCommand: 'gh',
    checkPaths: [path.join(PROGRAM_FILES, 'GitHub CLI', 'gh.exe')],
  },
  {
    id: 'github-desktop',
    section: 'dev',
    subCategory: 'collab',
    name: 'GitHub Desktop',
    vendor: 'GitHub',
    iconUrl: iconFromDomain('desktop.github.com'),
    description: 'Interfaz visual limpia para commits, diffs, ramas y pull requests sin pelearte con conflictos en consola.',
    wingetId: 'GitHub.GitHubDesktop',
    officialUrl: 'https://desktop.github.com/',
    downloadUrl: 'https://desktop.github.com/',
    sizeHint: '125 MB',
    tags: ['Git Visual', 'GitHub'],
    registryMatch: /github desktop/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'GitHubDesktop', 'GitHubDesktop.exe')],
  },
  {
    id: 'postman',
    section: 'dev',
    subCategory: 'collab',
    name: 'Postman',
    vendor: 'Postman Inc.',
    iconUrl: iconFromDomain('postman.com'),
    description: 'Cliente visual colaborativo para probar APIs REST/GraphQL, colecciones compartidas y variables de entorno.',
    wingetId: 'Postman.Postman',
    officialUrl: 'https://www.postman.com/',
    downloadUrl: 'https://www.postman.com/downloads/',
    sizeHint: '155 MB',
    tags: ['APIs', 'Colaboración'],
    registryMatch: /^postman/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Postman', 'Postman.exe')],
  },
  {
    id: 'bruno',
    section: 'dev',
    subCategory: 'collab',
    name: 'Bruno',
    vendor: 'usebruno',
    iconUrl: iconFromDomain('usebruno.com'),
    description: 'Cliente de APIs open-source y offline que guarda colecciones directamente en tu repositorio Git sin cuentas.',
    wingetId: 'Bruno.Bruno',
    officialUrl: 'https://www.usebruno.com/',
    downloadUrl: 'https://www.usebruno.com/downloads',
    sizeHint: '88 MB',
    tags: ['APIs', 'Git-friendly'],
    registryMatch: /^bruno/i,
    checkPaths: [],
  },
  {
    id: 'dbeaver',
    section: 'dev',
    subCategory: 'collab',
    name: 'DBeaver Community',
    vendor: 'DBeaver Corp',
    iconUrl: iconFromDomain('dbeaver.io'),
    description: 'Cliente SQL universal y gratuito para PostgreSQL, MySQL, SQLite, SQL Server y MongoDB.',
    wingetId: 'dbeaver.dbeaver',
    officialUrl: 'https://dbeaver.io/',
    downloadUrl: 'https://dbeaver.io/download/',
    sizeHint: '128 MB',
    tags: ['Bases de datos', 'SQL'],
    registryMatch: /dbeaver/i,
    checkPaths: [path.join(PROGRAM_FILES, 'DBeaver', 'dbeaver.exe')],
  },
  {
    id: 'figma',
    section: 'dev',
    subCategory: 'collab',
    name: 'Figma',
    vendor: 'Figma Inc.',
    iconUrl: iconFromDomain('figma.com'),
    description: 'Diseño de interfaces UI/UX y prototipado colaborativo en vivo con inspección de CSS para frontend.',
    wingetId: 'Figma.Figma',
    officialUrl: 'https://www.figma.com/downloads/',
    downloadUrl: 'https://www.figma.com/downloads/',
    sizeHint: '105 MB',
    tags: ['UI / UX', 'Colaboración'],
    registryMatch: /^figma/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Figma', 'Figma.exe')],
  },
  {
    id: 'notion',
    section: 'dev',
    subCategory: 'org',
    name: 'Notion',
    vendor: 'Notion Labs',
    iconUrl: iconFromDomain('notion.so'),
    description: 'Espacio de trabajo todo-en-uno para documentación técnica, roadmaps, tableros Kanban y wikis de equipo.',
    wingetId: 'Notion.Notion',
    officialUrl: 'https://www.notion.so/',
    downloadUrl: 'https://www.notion.so/desktop',
    sizeHint: '112 MB',
    tags: ['Organización', 'Docs / Kanban'],
    registryMatch: /^notion/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Programs', 'Notion', 'Notion.exe')],
  },
  {
    id: 'obsidian',
    section: 'dev',
    subCategory: 'org',
    name: 'Obsidian',
    vendor: 'Obsidian',
    iconUrl: iconFromDomain('obsidian.md'),
    description: 'Base de conocimiento local en Markdown con grafo de notas, snippets de código y máxima privacidad offline.',
    wingetId: 'Obsidian.Obsidian',
    officialUrl: 'https://obsidian.md/',
    downloadUrl: 'https://obsidian.md/download',
    sizeHint: '68 MB',
    tags: ['Organización', 'Markdown'],
    registryMatch: /^obsidian/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'Obsidian', 'Obsidian.exe')],
  },
  {
    id: 'flow-launcher',
    section: 'dev',
    subCategory: 'org',
    name: 'Flow Launcher',
    vendor: 'Flow-Launcher',
    iconUrl: iconFromDomain('flowlauncher.com'),
    description: 'Lanzador estilo Spotlight/Raycast para Windows: abre proyectos, busca archivos, comandos y plugins al instante.',
    wingetId: 'Flow-Launcher.Flow-Launcher',
    officialUrl: 'https://www.flowlauncher.com/',
    downloadUrl: 'https://www.flowlauncher.com/',
    sizeHint: '42 MB',
    tags: ['Spotlight W11', 'Productividad'],
    registryMatch: /flow launcher/i,
    checkPaths: [path.join(LOCAL_APPDATA, 'FlowLauncher', 'Flow.Launcher.exe')],
  },
];

// =========================================================================
// Política de instalación del catálogo.
// El tipo de instalador NO se deduce del texto de la URL: cada entrada tiene
// una estrategia declarada y el instalador la consume sin tocar la interfaz.
// Las URLs directas se toman de los manifiestos oficiales de WinGet/fabricante;
// las páginas de descarga nunca se tratan como instaladores.
// =========================================================================
const INSTALLER_KINDS = new Set([
  'silent-exe',
  'msi',
  'launcher-installer',
  'portable-zip',
  'store',
  'manual-only',
]);
const INSTALLER_SCOPES = new Set(['user', 'machine']);

const WINGET_LINKS_DIR = path.join(LOCAL_APPDATA, 'Microsoft', 'WinGet', 'Links');
const WINGET_PACKAGES_DIR = path.join(LOCAL_APPDATA, 'Microsoft', 'WinGet', 'Packages');
const PORTABLE_APPS_DIR = path.join(LOCAL_APPDATA, 'XHANNIZER0', 'apps');

// Portables reales: WinGet no puede instalarlos desde un contexto elevado
// (0x8a15007d). Se descarga el ZIP oficial con SHA-256 del manifiesto y se
// extrae siempre dentro de %LOCALAPPDATA%\XHANNIZER0\apps\<id>.
const PORTABLE_ZIP_APPS = {
  'geek-uninstaller': {
    zipUrl: 'https://geekuninstaller.com/geek.zip',
    sha256: 'b4eed5dfc430ecf74a7b2ab98ede605d32d51fcf79bb2a0878021ea88671cdc9',
    executable: 'geek.exe',
  },
};

// Intención «portable-zip» heredada de la política base, pero sin ZIP propio
// publicado: estas entradas siguen instalándose por WinGet. El validador las
// permite de forma explícita; un override remoto no puede declararlas portable.
const PORTABLE_KIND_WITHOUT_SPEC = new Set(['msi-afterburner', 'occt', 'monitorian', 'itch-app']);

function portableInstallDir(item) {
  return path.join(PORTABLE_APPS_DIR, String(item.id).replace(/[^a-z0-9-]/g, '_'));
}

// Correcciones y metadatos que no conviene mezclar dentro de los objetos
// literales del catálogo (son comunes a varias entradas o dependen del ID).
const INSTALL_POLICY = {
  'geek-uninstaller': {
    installerKind: 'portable-zip',
    extraPaths: [path.join(WINGET_PACKAGES_DIR, 'GeekUninstaller.GeekUninstaller_Winget.Source_8wekyb3d8bbwe', 'geek.exe')],
  },
  furmark2: {
    installerKind: 'launcher-installer',
    directInstallUrl: 'https://geeks3d.com/downloads/2025/fm2/2_10_dbc69dd0a08da5ff09169a4fc759ddaa/FurMark_2.10.2_Win64_Setup.exe',
    expectedSha256: '88c07e0c674676bb486d3d46d73605925983b3afa8f292a2d9707ad919a3ea9b',
    extraPaths: [path.join(WINGET_PACKAGES_DIR, 'Geeks3D.FurMark.2_Winget.Source_8wekyb3d8bbwe', 'FurMark_win64', 'FurMark_GUI.exe')],
  },
  'msi-afterburner': { installerKind: 'portable-zip', installerScope: 'machine' },
  occt: { installerKind: 'portable-zip', installerScope: 'machine', extraPaths: [path.join(WINGET_LINKS_DIR, 'occt.exe')] },
  'fan-control': { installerKind: 'launcher-installer' },
  monitorian: { installerKind: 'portable-zip', installerScope: 'machine', extraPaths: [path.join(WINGET_LINKS_DIR, 'Monitorian.exe')] },
  'itch-app': { installerKind: 'portable-zip', installerScope: 'machine' },
  bun: { installerKind: 'manual-only', extraPaths: [path.join(WINGET_LINKS_DIR, 'bun.exe')] },
  rufus: { installerKind: 'launcher-installer' },
  discord: { installerKind: 'launcher-installer' },
  ollama: { installerKind: 'launcher-installer' },
  playnite: { installerKind: 'launcher-installer' },
  'flow-launcher': { installerKind: 'launcher-installer' },
  zed: { installerKind: 'launcher-installer' },
  'tor-browser': { installerKind: 'launcher-installer' },
  notepadpp: { installerKind: 'launcher-installer' },
  sumatrapdf: { installerKind: 'launcher-installer' },
  everything: { installerKind: 'launcher-installer' },
};

// URLs directas y firmadas publicadas por los manifiestos oficiales. Se rellenan
// desde la auditoría del catálogo; una landing page jamás entra aquí.
const DIRECT_INSTALL_URLS = {
  '7zip': 'https://github.com/ip7z/7zip/releases/download/26.06/7z2606-x64.msi',
  'android-studio': 'https://edgedl.me.gvt1.com/android/studio/install/2026.2.2.10/android-studio-rabbit2-patch2-windows.exe',
  audacity: 'https://github.com/audacity/audacity/releases/download/Audacity-4.0.2/audacity-win-4.0.2-x86_64.msi',
  bandizip: 'https://bandisoft.app/bandizip/BANDIZIP-SETUP-STD-X64.EXE',
  battlenet: 'https://downloader.battle.net/download/getInstaller?os=win&installer=Battle.net-Setup.exe',
  blender: 'https://download.blender.org/release/Blender5.3/blender-5.3.0-windows-x64.msi',
  brave: 'https://github.com/brave/brave-browser/releases/download/v1.100.58/BraveBrowserStandaloneSilentSetup.exe',
  bruno: 'https://github.com/usebruno/bruno/releases/download/v4.4.0/bruno_4.4.0_x64_win.exe',
  'chrome': 'https://dl.google.com/dl/chrome/install/googlechromestandaloneenterprise64.msi',
  'claude-desktop': 'https://downloads.claude.ai/releases/win32/x64/6.28899.6/Claude-2f5fc59b2d1c672dd9dced86720c50f48cca0cf9.exe',
  'cpu-z': 'https://download.cpuid.com/cpu-z/cpu-z_3.02-en.exe',
  'crystaldiskinfo': 'https://sourceforge.net/projects/crystaldiskinfo/files/9.9.5/CrystalDiskInfo9_9_5.exe',
  'crystaldiskmark': 'https://sourceforge.net/projects/crystaldiskmark/files/9.0.3/CrystalDiskMark9_0_3.exe',
  curseforge: 'https://curseforge.overwolf.com/downloads/curseforge-latest-win64.exe',
  ddu: 'https://www.wagnardsoft.com/DDU/download/DDU%20v18.1.5.3_setup.exe',
  discord: 'https://stable.dl2.discordapp.net/distro/app/stable/win/x64/1.0.9270/DiscordSetup.exe',
  'docker-desktop': 'https://desktop.docker.com/win/main/amd64/247138/Docker%20Desktop%20Installer.exe',
  'dotnet-desktop-8': 'https://download.microsoft.com/download/f5126c7f-c450-4883-a6ac-db5a8625bd16/3a6bc153-80ae-4859-80d1-3f251d2485e0/windowsdesktop-runtime-8.0.34-win-x64.exe',
  'dotnet-desktop-9': 'https://download.microsoft.com/download/257e5b34-a28e-4b26-90a7-b20332ca8015/caddd012-8bc6-4f3e-b17c-3b6d3c4c895a/windowsdesktop-runtime-9.0.23-win-x64.exe',
  'ea-app': 'https://origin-a.akamaihd.net/EA-Desktop-Client-Download/installer-releases/EAappInstaller-13.836.0.6349-16817646.exe',
  edge: 'https://download.microsoft.com/download/6a05dff7-d4e0-4e1f-a773-efe3f9c17341/MicrosoftEdgeEnterpriseX64.msi',
  'epic-games': 'https://epicgames-download1.akamaized.net/Builds/UnrealEngineLauncher/Installers/Windows/EpicInstaller-20.3.3.msi?launcherfilename=EpicInstaller-20.3.3.msi',
  everything: 'https://www.voidtools.com/Everything-1.4.1.1032.x64.msi',
  'fan-control': 'https://github.com/Rem0o/FanControl.Releases/releases/download/V287/FanControl_287_net_10_0_Installer.exe',
  figma: 'https://desktop.figma.com/win/build/Figma-126.12.8.exe',
  firefox: 'https://download-installer.cdn.mozilla.net/pub/firefox/releases/160.0.1/win64/en-US/Firefox%20Setup%20160.0.1.exe',
  'flow-launcher': 'https://github.com/Flow-Launcher/Flow.Launcher/releases/download/v2.1.4/Flow-Launcher-Setup.exe',
  floorp: 'https://github.com/Floorp-Projects/Floorp/releases/download/v12.21.0/floorp-windows-x86_64.installer.exe',
  git: 'https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.1/Git-2.56.1-64-bit.exe',
  'github-cli': 'https://github.com/cli/cli/releases/download/v2.106.0/gh_2.106.0_windows_amd64.msi',
  'github-desktop': 'https://desktop.githubusercontent.com/releases/3.7.1-534cde99/GitHubDesktopSetup-x64.exe',
  'gog-galaxy': 'https://content-system.gog.com/open_link/download?path=/open/galaxy/client/setup_galaxy_2.1.10.56.exe',
  golang: 'https://go.dev/dl/go1.27.4.windows-amd64.msi',
  'gpu-z': 'https://us1-dl.techpowerup.com/files/GPU-Z.2.72.0.exe',
  handbrake: 'https://github.com/HandBrake/HandBrake/releases/download/1.11.2/HandBrake-1.11.2-x86_64-Win_GUI.exe',
  'heroic-launcher': 'https://github.com/Heroic-Games-Launcher/HeroicGamesLauncher/releases/download/v2.22.4/Heroic-2.22.4-Setup-x64.exe',
  'hwinfo64': 'https://www.sac.sk/download/utildiag/hwi_860x.exe',
  hwmonitor: 'https://download.cpuid.com/hwmonitor/hwmonitor_1.68.exe',
  'jan-ai': 'https://github.com/janhq/jan/releases/download/v0.8.8/Jan_0.8.8_x64-setup.exe',
  'java-temurin-21': 'https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1+2/OpenJDK21U-jre_x64_windows_hotspot_21.0.13.1_2.msi',
  'jetbrains-toolbox': 'https://download.jetbrains.com/toolbox/jetbrains-toolbox-3.9.2.89815.exe',
  keepassxc: 'https://github.com/keepassxreboot/keepassxc/releases/download/2.8.0/KeePassXC-2.8.0-x64.msi',
  'librewolf': 'https://dl.librewolf.net/librewolf/161.0-1/librewolf-161.0-1-windows-x86_64-setup.exe',
  'lm-studio': 'https://installers.lmstudio.ai/win32/x64/0.4.29-2/LM-Studio-0.4.29-2-x64.exe',
  localsend: 'https://github.com/localsend/localsend/releases/download/v1.19.0/LocalSend-1.19.0-windows-x86-64.exe',
  'minecraft-launcher': 'https://launcher.mojang.com/download/MinecraftInstaller.msi',
  modrinth: 'https://launcher-files.modrinth.com/versions/0.23.5/windows/Modrinth%20App_0.23.5_x64-setup.exe',
  moonlight: 'https://github.com/moonlight-stream/moonlight-qt/releases/download/v6.2.0/MoonlightSetup-6.2.0.exe',
  neovim: 'https://github.com/neovim/neovim/releases/download/v0.12.6/nvim-win64.msi',
  'nodejs-lts': 'https://nodejs.org/dist/v26.13.1/node-v26.13.1-x64.msi',
  notepadpp: 'https://github.com/notepad-plus-plus/notepad-plus-plus/releases/download/v8.9.9.1/npp.8.9.9.1.Installer.x64.msi',
  notion: 'https://desktop-release.notion-static.com/Notion%20Setup%207.44.1.exe',
  nvcleanstall: 'https://closest-dl.techpowerup.com/files/NVCleanstall_1.19.0.exe',
  'obs-studio': 'https://github.com/obsproject/obs-studio/releases/download/33.0.3/OBS-Studio-33.0.3-Windows-x64-Installer.exe',
  obsidian: 'https://github.com/obsidianmd/obsidian-releases/releases/download/v1.15.1/Obsidian-1.15.1.exe',
  ollama: 'https://github.com/ollama/ollama/releases/download/v0.40.19/OllamaSetup.exe',
  opera: 'https://get.geo.opera.com/pub/opera/desktop/141.0.6089.33/win/Opera_141.0.6089.33_Setup_x64.exe',
  'opera-gx': 'https://get.geo.opera.com/pub/opera_gx/140.0.6074.73/win/Opera_GX_140.0.6074.73_Setup_x64.exe',
  peazip: 'https://github.com/peazip/PeaZip/releases/download/11.4.0/peazip-11.4.0.WIN64.exe',
  playnite: 'https://github.com/JosefNemec/Playnite/releases/download/10.65/Playnite1065.exe',
  powertoys: 'https://github.com/microsoft/PowerToys/releases/download/v0.102.3101/PowerToysUserSetup-0.102.3101.0-x64.exe',
  python3: 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe',
  qbittorrent: 'https://sourceforge.net/projects/qbittorrent/files/qbittorrent-win32/qbittorrent-5.3.1/qbittorrent_5.3.1_x64_setup.exe',
  'riot-client': 'https://valorant.secure.dyn.riotcdn.net/channels/public/x/installer/current/live.live.latam.exe',
  'rockstar-launcher': 'https://gamedownloads.rockstargames.com/public/installer/Rockstar-Games-Launcher.exe',
  rustup: 'https://static.rust-lang.org/rustup/archive/1.29.3/x86_64-pc-windows-msvc/rustup-init.exe',
  rufus: 'https://github.com/pbatard/rufus/releases/download/v4.16/rufus-4.16.exe',
  sharex: 'https://github.com/ShareX/ShareX/releases/download/v22.5.0/ShareX-22.5.0-setup-x64.exe',
  'steam': 'https://cdn.akamai.steamstatic.com/client/installer/SteamSetup.exe',
  'sublime-text': 'https://download.sublimetext.com/sublime_text_build_4215_x64_setup.exe',
  sumatrapdf: 'https://www.sumatrapdfreader.org/dl/rel/3.6.1/SumatraPDF-3.6.1-64-install.exe',
  'system-informer': 'https://github.com/winsiderss/si-builds/releases/download/v4.0.26241.138/systeminformer-build-release-setup.exe',
  'tor-browser': 'https://archive.torproject.org/tor-package-archive/torbrowser/16.0.3/tor-browser-windows-x86_64-portable-16.0.3.exe',
  'ubisoft-connect': 'https://static3.cdn.ubi.com/orbit/launcher_installer/UbisoftConnectInstaller.exe',
  'vcredist-2013': 'https://download.visualstudio.microsoft.com/download/pr/10912041/cee5d6bca2ddbcd039da727bf4acb48a/vcredist_x64.exe',
  vivaldi: 'https://downloads.vivaldi.com/stable/Vivaldi.8.3.4191.47.x64.exe',
  vlc: 'https://download.videolan.org/pub/videolan/vlc/3.0.24/win64/vlc-3.0.24-win64.msi',
  waterfox: 'https://cdn.waterfox.com/waterfox/releases/6.7.9/WINNT_x86_64/Waterfox%20Setup%206.7.9.exe',
  windsurf: 'https://windsurf-stable.codeiumdata.com/win32-x64-user/stable/c46c49e94b4d3f41181204d59809d8f1b2c48d68/WindsurfUserSetup-x64-2.3.15.exe',
  winrar: 'https://www.rarlab.com/rar/winrar-x64-723.exe',
  vscode: 'https://vscode.download.prss.microsoft.com/dbazure/download/stable/661626d0e72f97806550790a98fb87116c9db825/VSCodeUserSetup-x64-1.148.0.exe',
  'visual-studio-community': 'https://download.visualstudio.microsoft.com/download/pr/95995f57-8355-4ff5-8d90-a7e1669fb3b3/b21b79a605c527c2a4e7d93676e0ec4aab84e51bc16229092d1626b6d47926c4/vs_Community.exe',
  'xna-redist': 'https://download.microsoft.com/download/5/3/A/53A804C8-EC78-43CD-A0F0-2FB4D45603D3/xnafx40_redist.msi',
  zed: 'https://github.com/zed-industries/zed/releases/download/v1.30.2/Zed-x86_64.exe',
};

function isDirectInstallerUrl(url) {
  return /^https:\/\//i.test(String(url || '')) && /\.(exe|msi)(?:\?|$)/i.test(String(url || ''));
}

function applyInstallPolicy(item) {
  const explicit = INSTALL_POLICY[item.id] || {};
  const portable = PORTABLE_ZIP_APPS[item.id] || null;
  const declaredKind = INSTALLER_KINDS.has(item.installerKind) ? item.installerKind : null;
  const declaredScope = INSTALLER_SCOPES.has(item.installerScope) ? item.installerScope : null;
  const directInstallUrl = item.directInstallUrl || explicit.directInstallUrl || DIRECT_INSTALL_URLS[item.id]
    || (portable ? portable.zipUrl : null)
    || (isDirectInstallerUrl(item.downloadUrl) ? item.downloadUrl : null);
  const fallbackKind = item.wingetSource === 'msstore'
    ? 'store'
    : !item.wingetId
      ? 'manual-only'
      : isDirectInstallerUrl(directInstallUrl)
        ? 'launcher-installer'
        : 'manual-only';
  const installerKind = declaredKind || explicit.installerKind || (portable ? 'portable-zip' : fallbackKind);
  const installerScope = declaredScope || explicit.installerScope || null;
  const shaCandidate = String(explicit.expectedSha256 || item.expectedSha256 || '');
  const expectedSha256 = /^[a-f0-9]{64}$/i.test(shaCandidate) ? shaCandidate.toLowerCase() : null;
  const portablePath = portable ? path.join(portableInstallDir(item), portable.executable) : null;
  const checkPaths = [...new Set([
    ...(item.checkPaths || []),
    ...(Array.isArray(explicit.extraPaths) ? explicit.extraPaths : []),
    ...(portablePath ? [portablePath] : []),
  ])];
  return {
    ...item,
    ...(directInstallUrl ? { directInstallUrl } : {}),
    ...(expectedSha256 ? { expectedSha256 } : {}),
    ...(installerScope ? { installerScope } : {}),
    installerKind,
    ...((item.silentArgs || explicit.silentArgs) ? { silentArgs: item.silentArgs || explicit.silentArgs } : {}),
    ...((item.manualOnly === true || explicit.manualOnly === true) ? { manualOnly: true } : {}),
    ...(checkPaths.length ? { checkPaths } : {}),
    ...(portable ? {
      portableZip: {
        url: portable.zipUrl,
        sha256: portable.sha256,
        executable: portable.executable,
        installDir: portableInstallDir(item),
      },
    } : {}),
  };
}

// Escaneo real de programas instalados en Windows (Registro Uninstall + AppX + PATH)
function scanWindowsInstalledApps() {
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$paths = @(
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
  'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
)
$reg = Get-ItemProperty $paths | Where-Object { $_.DisplayName } | Select-Object DisplayName, DisplayVersion, InstallLocation, DisplayIcon
$appx = Get-AppxPackage | Select-Object Name, Version
$cliNames = @('git','node','python','go','cargo','bun','code','nvim','gh','docker','wt','pwsh','ollama')
$cliFound = @{}
foreach ($c in $cliNames) {
  $cmd = Get-Command $c -ErrorAction SilentlyContinue
  if ($cmd) { $cliFound[$c] = $cmd.Source }
}
@{ reg = @($reg); appx = @($appx); cli = $cliFound } | ConvertTo-Json -Depth 3 -Compress
`;
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
      { windowsHide: true, timeout: 12000, maxBuffer: 6 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve({ reg: [], appx: [], cli: {} });
          return;
        }
        try {
          const parsed = JSON.parse(String(stdout).trim());
          resolve({
            reg: Array.isArray(parsed.reg) ? parsed.reg : [],
            appx: Array.isArray(parsed.appx) ? parsed.appx : [],
            cli: parsed.cli || {},
          });
        } catch {
          resolve({ reg: [], appx: [], cli: {} });
        }
      }
    );
  });
}

function cleanIconExePath(displayIcon) {
  if (!displayIcon) return null;
  const cleaned = String(displayIcon).replace(/^"|"$/g, '').split(',')[0].trim();
  if (/\.exe$/i.test(cleaned) && fs.existsSync(cleaned)) return cleaned;
  return null;
}

function detectInstalledPath(item) {
  for (const candidate of item.checkPaths || []) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // Ignorar
    }
  }
  return null;
}

// Misma verificación usada por el catálogo y por el instalador: rutas, Registro,
// AppX y PATH. Así ningún `done` puede emitirse solo porque WinGet devolvió 0.
function matchInstalledSnapshot(item, installedPath, snapshot) {
  let pathFound = installedPath;
  let installed = Boolean(pathFound);
  let installedVersion = null;

  if (item.registryMatch) {
    const regHit = (snapshot.reg || []).find((r) => item.registryMatch.test(String(r.DisplayName || '')));
    if (regHit) {
      installed = true;
      installedVersion = regHit.DisplayVersion || null;
      if (!pathFound) pathFound = cleanIconExePath(regHit.DisplayIcon);
    }
  }
  if (!installed && item.appxMatch) {
    const appxHit = (snapshot.appx || []).find((a) => item.appxMatch.test(String(a.Name || '')));
    if (appxHit) {
      installed = true;
      installedVersion = appxHit.Version || null;
    }
  }
  if (item.cliCommand && (snapshot.cli || {})[item.cliCommand]) {
    installed = true;
    if (!pathFound) pathFound = snapshot.cli[item.cliCommand];
  }
  return { installed, installedPath: pathFound, installedVersion };
}

async function isCatalogItemInstalled(item) {
  const directPath = detectInstalledPath(item);
  if (directPath) return { installed: true, installedPath: directPath };
  if (process.platform !== 'win32' || (!item.registryMatch && !item.appxMatch && !item.cliCommand)) {
    return { installed: false, installedPath: null };
  }
  const snapshot = await scanWindowsInstalledApps();
  const result = matchInstalledSnapshot(item, directPath, snapshot);
  return { installed: result.installed, installedPath: result.installedPath };
}

// =========================================================================
// Catálogo remoto: correcciones y altas publicadas en catalog-overrides.json del repositorio.
// Se valida todo: solo HTTPS, IDs de WinGet bien formados y, para un enlace de descarga
// directa, el mismo dominio que el original. Los programas nuevos solo se instalan por WinGet.
// =========================================================================
const WINGET_ID_RE = /^[A-Za-z0-9][A-Za-z0-9.+_-]{1,120}$/;
const SECTIONS = ['herramientas', 'launchers', 'navegadores', 'utilidades', 'dev'];
let overrides = { items: {}, added: [] };

const isHttps = (u) => {
  try {
    return new URL(u).protocol === 'https:';
  } catch {
    return false;
  }
};
const hostOf = (u) => {
  try {
    return new URL(u).hostname.toLowerCase();
  } catch {
    return null;
  }
};
const shortText = (v, max) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);

// Solo se aceptan URLs directas de hosts ya usados por el catálogo oficial.
const TRUSTED_INSTALL_HOSTS = new Set(
  [
    ...CATALOG.map((c) => c.downloadUrl),
    ...Object.values(DIRECT_INSTALL_URLS),
    ...Object.values(INSTALL_POLICY).map((p) => p.directInstallUrl),
  ].map(hostOf).filter(Boolean)
);
const isTrustedDirectUrl = (url, base) => {
  if (!isHttps(url) || !isDirectInstallerUrl(url)) return false;
  const host = hostOf(url);
  return Boolean(host) && (
    host === hostOf(base.officialUrl) ||
    host === hostOf(base.downloadUrl) ||
    TRUSTED_INSTALL_HOSTS.has(host)
  );
};

function validateOverrides(raw) {
  const clean = { items: {}, added: [] };
  if (!raw || raw.format !== 1) return clean;
  for (const [id, o] of Object.entries(raw.items || {})) {
    const base = CATALOG.find((c) => c.id === id);
    if (!base || !o || typeof o !== 'object') continue;
    const patch = {};
    if (WINGET_ID_RE.test(String(o.wingetId || ''))) patch.wingetId = o.wingetId;
    if (isHttps(o.officialUrl)) patch.officialUrl = o.officialUrl;
    if (isHttps(o.downloadUrl) && base.downloadUrl && hostOf(o.downloadUrl) === hostOf(base.downloadUrl)) patch.downloadUrl = o.downloadUrl;
    if (isTrustedDirectUrl(o.directInstallUrl, base)) patch.directInstallUrl = o.directInstallUrl;
    const declaredKind = String(o.installerKind || '');
    if (INSTALLER_KINDS.has(declaredKind) && (declaredKind !== 'portable-zip' || PORTABLE_ZIP_APPS[id])) {
      patch.installerKind = declaredKind;
    }
    if (INSTALLER_SCOPES.has(String(o.installerScope || ''))) patch.installerScope = o.installerScope;
    if (shortText(o.silentArgs, 120)) patch.silentArgs = o.silentArgs.trim();
    if (o.manualOnly === true) patch.manualOnly = true;
    if (shortText(o.description, 300)) patch.description = o.description.trim();
    if (o.hidden === true) patch.hidden = true;
    if (Object.keys(patch).length) clean.items[id] = patch;
  }
  const seenAddedIds = new Set(CATALOG.map((c) => c.id));
  for (const a of (Array.isArray(raw.added) ? raw.added : []).slice(0, 50)) {
    if (!a || !/^[a-z0-9-]{2,40}$/.test(String(a.id)) || seenAddedIds.has(a.id)) continue;
    if (!SECTIONS.includes(a.section) || !WINGET_ID_RE.test(String(a.wingetId || '')) || !isHttps(a.officialUrl)) continue;
    const name = shortText(a.name, 60);
    if (!name) continue;
    seenAddedIds.add(a.id);
    const domain = /^[a-z0-9.-]{3,80}$/i.test(String(a.iconDomain || '')) ? a.iconDomain : hostOf(a.officialUrl);
    clean.added.push({
      id: a.id,
      section: a.section,
      name,
      vendor: shortText(a.vendor, 60) || name,
      iconUrl: iconFromDomain(domain),
      description: shortText(a.description, 300) || '',
      wingetId: a.wingetId,
      officialUrl: a.officialUrl,
      tags: (Array.isArray(a.tags) ? a.tags : []).filter((t) => shortText(t, 24)).slice(0, 4),
      remote: true,
    });
  }
  return clean;
}

function setCatalogOverrides(raw) {
  overrides = validateOverrides(raw);
  return { items: Object.keys(overrides.items).length, added: overrides.added.length };
}

function effectiveCatalog() {
  return [
    ...CATALOG.map((item) => (overrides.items[item.id] ? { ...item, ...overrides.items[item.id] } : item)),
    ...overrides.added,
  ].filter((item) => !item.hidden).map(applyInstallPolicy);
}

async function getCatalogWithStatusAsync() {
  const snapshot = await scanWindowsInstalledApps();

  return effectiveCatalog().map((item) => {
    const status = matchInstalledSnapshot(item, detectInstalledPath(item), snapshot);
    return {
      ...item,
      installed: status.installed,
      installedPath: status.installedPath,
      installedVersion: status.installedVersion,
    };
  });
}

function getCatalogWithStatus() {
  return effectiveCatalog().map((item) => {
    const installedPath = detectInstalledPath(item);
    return {
      ...item,
      installed: Boolean(installedPath),
      installedPath,
      installedVersion: null,
    };
  });
}

function getCatalogItem(id) {
  return effectiveCatalog().find((item) => item.id === id) || null;
}

module.exports = {
  CATALOG,
  INSTALLER_KINDS,
  INSTALLER_SCOPES,
  PORTABLE_APPS_DIR,
  effectiveCatalog,
  iconFromDomain,
  setCatalogOverrides,
  validateOverrides,
  getCatalogWithStatus,
  getCatalogWithStatusAsync,
  getCatalogItem,
  detectInstalledPath,
  isCatalogItemInstalled,
};
