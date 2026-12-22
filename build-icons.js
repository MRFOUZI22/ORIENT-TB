// Icon generation script for Electron app
// This script helps create properly sized icons from your logo_transaction.png

const fs = require('fs');
const path = require('path');

// Check if sharp is available for image processing
let sharp;
try {
  sharp = require('sharp');
} catch (e) {
  console.log('Sharp not found. Install with: npm install sharp');
  console.log('For now, using existing PNG as-is');
}

// Check if png-to-ico is available for ICO generation
let pngToIco;
try {
  pngToIco = require('png-to-ico').default;
} catch (e) {
  console.log('png-to-ico not found. Install with: npm install png-to-ico');
}

const sourceIcon = path.join(__dirname, 'src/renderer/public/logo_transaction.png');
const outputDir = path.join(__dirname, 'build/icons');

async function generateIcons() {
  if (!fs.existsSync(sourceIcon)) {
    console.error('Source icon not found:', sourceIcon);
    return;
  }

  // Create output directory
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  if (sharp) {
    try {
      // Generate different sizes for Windows
      const sizes = [16, 32, 48, 64, 128, 256];
      
      for (const size of sizes) {
        await sharp(sourceIcon)
          .resize(size, size)
          .toFile(path.join(outputDir, `icon_${size}x${size}.png`));
        console.log(`Generated ${size}x${size} icon`);
      }

      // Generate ICO file for Windows
      if (pngToIco) {
        const icoPath = path.join(outputDir, 'icon.ico');
        const icoBuffer = await pngToIco(sourceIcon);
        fs.writeFileSync(icoPath, icoBuffer);
        console.log('Generated ICO file');
      } else {
        // Fallback: just copy the PNG as ICO (not ideal but better than nothing)
        fs.copyFileSync(sourceIcon, path.join(outputDir, 'icon.ico'));
        console.log('Copied PNG as ICO (fallback)');
      }
      
    } catch (error) {
      console.error('Error generating icons:', error);
    }
  } else {
    // Just copy the original if sharp is not available
    fs.copyFileSync(sourceIcon, path.join(outputDir, 'icon.png'));
    console.log('Copied original icon to build/icons/icon.png');
    
    // Try to generate ICO with png-to-ico even without sharp
    if (pngToIco) {
      try {
        const icoPath = path.join(outputDir, 'icon.ico');
        const icoBuffer = await pngToIco(sourceIcon);
        fs.writeFileSync(icoPath, icoBuffer);
        console.log('Generated ICO file (without sharp)');
      } catch (error) {
        console.error('Error generating ICO:', error);
        // Fallback: copy PNG as ICO
        fs.copyFileSync(sourceIcon, path.join(outputDir, 'icon.ico'));
        console.log('Copied PNG as ICO (fallback)');
      }
    } else {
      // Fallback: copy PNG as ICO
      fs.copyFileSync(sourceIcon, path.join(outputDir, 'icon.ico'));
      console.log('Copied PNG as ICO (fallback)');
    }
  }
}

// Run if called directly
if (require.main === module) {
  generateIcons();
}

module.exports = { generateIcons };
