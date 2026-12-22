const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
  packagerConfig: {
    asar: true,
    extraResource: [
      'src/scripts/init-database.sql',
      'src/scripts/migration.sql',
      'src/scripts/migrations/007_add_companies_table.sql'
    ]
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        // setupIcon: path.resolve(__dirname, 'assets/installer/setup-icon.ico'), // installer window + taskbar icon
        // iconUrl: '',                // required for signed installers
        // loadingGif: path.resolve(__dirname, 'assets/installer/loading.gif'),    // splash animation while unpacking
        setupExe: 'ORIENT-Installer.exe',                                       // generated exe name
        setupMsi: 'ORIENT-Installer.msi',                                       // optional MSI name
        title: 'ORIENT Financial Transactions Setup',                           // window title
        authors: 'ORIENT',                                                      // author string in details
        // certificateFile: path.resolve(__dirname, 'certs/code-signing.pfx'),     // optional code-sign cert
        // certificatePassword: process.env.WINDOWS_CERT_PASSWORD                  // pulled from env at build time
      },
    },
  ],

  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
   
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
