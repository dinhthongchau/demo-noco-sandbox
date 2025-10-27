import { Sandbox } from '@e2b/code-interpreter'
import * as fs from 'fs'
import * as path from 'path'
import 'dotenv/config'

// Create output directory if not exists
const outputDir = path.join(process.cwd(), 'output')
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
}

console.log('🔧 Initializing E2B Sandbox...')
const sbx = await Sandbox.create()
console.log('✅ Sandbox created')

// Upload raw image file
const imagePath = 'test.png'
const sandboxImagePath = '/home/user/test.png'

if (fs.existsSync(imagePath)) {
    console.log(`📤 Uploading ${imagePath} to sandbox...`)
    const imageContent = fs.readFileSync(imagePath)
    // Convert Buffer to base64 string for E2B
    const base64Content = imageContent.toString('base64')
    await sbx.files.write(sandboxImagePath, base64Content)
    console.log(`✅ Image uploaded (${imageContent.length} bytes)`)
} else {
    console.error(`❌ ${imagePath} not found`)
    process.exit(1)
}

// Download raw image back from sandbox
console.log(`\n📥 Downloading image from sandbox...`)
const downloadedImage = await sbx.files.read(sandboxImagePath)
console.log(`✅ Image downloaded (type: ${typeof downloadedImage})`)

// Save downloaded image to output directory
const outputImagePath = path.join(outputDir, 'downloaded-testss.png')
fs.writeFileSync(outputImagePath, downloadedImage as string, { encoding: 'base64' })
console.log(`✅ Image saved to: ${outputImagePath}`)

// Verify file integrity
const originalSize = fs.statSync(imagePath).size
const downloadedSize = fs.statSync(outputImagePath).size
console.log(`\n📊 File sizes:`)
console.log(`   Original: ${originalSize} bytes`)
console.log(`   Downloaded: ${downloadedSize} bytes`)

if (originalSize === downloadedSize) {
    console.log('✅ File integrity verified - sizes match!')
} else {
    console.log('⚠️  Warning: File sizes differ')
}

await sbx.kill()
console.log('\n✅ Sandbox closed')
console.log('🎉 Done! Image downloaded and exported successfully.')
