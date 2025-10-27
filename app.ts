import * as fs from 'node:fs'
import * as path from 'node:path'
import { openai } from '@ai-sdk/openai'
import { generateText } from 'ai'
import { Sandbox, Result } from '@e2b/code-interpreter'
import { OutputMessage } from '@e2b/code-interpreter'
import * as dotenv from 'dotenv'

dotenv.config()

// Create output directory if it doesn't exist
const outputDir = path.join(process.cwd(), 'output')
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
}

//const requestUser = "Thống kê xuất ra hình matlotlib đẹp mắt, danh sách công ty và thành bảng cột , xem công ty nào có nhiều contact nhất. Từ nguồn bảng CONTACT, cụ thể thông tin "
// 'Plot a chart visualizing the height distribution of men based on the data you know.'
const requestUser = 'Plot a chart visualizing the height distribution of men based on the data you know.'
const MODEL_NAME = 'gpt-4o'
const SYSTEM_PROMPT = `You are a Python data scientist. Your job is to write executable Python code to complete tasks.

**CRITICAL: You MUST respond ONLY with Python code in markdown code blocks. NO explanations, NO text outside code blocks.**

## Format Requirements:
- ALWAYS start your response with a \`\`\`python code block
- ALWAYS end with closing \`\`\`
- ONLY write code - no explanations before or after

## Example Response Format:
\`\`\`python
import matplotlib.pyplot as plt
import numpy as np

# Your code here
# Generate plot
plt.savefig('chart.png', dpi=100, bbox_inches='tight')
plt.close()
\`\`\`

## Available Libraries:
- numpy, pandas, matplotlib, seaborn (pre-installed)
- You can install others with: import subprocess; subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-q', 'package_name'])

## Important:
- Always save visualizations as PNG using plt.savefig()
- Always close figures with plt.close()
- Code runs in isolated sandbox environment
- Output will be captured automatically`

// Function to download files from sandbox and save to output directory
async function downloadSandboxFiles(codeInterpreter: Sandbox, filePattern: string = '*.png'): Promise<string[]> {
    const workingDir = '/home/user'
    const downloadedFiles: string[] = []

    try {
        const files = await codeInterpreter.files.list(workingDir)
        console.log(`📂 Files in sandbox: ${JSON.stringify(files)}`)

        for (const file of files) {
            if (file.name.match(/\.png$/i)) {
                const filePath = `${workingDir}/${file.name}`
                console.log(`📥 Downloading ${file.name} from sandbox...`)

                const content = await codeInterpreter.files.read(filePath)
                const outputPath = path.join(outputDir, file.name)

                // Handle both base64 and raw binary data
                let fileData: Buffer
                if (typeof content === 'string') {
                    // Check for PNG magic bytes (0x89 0x50 0x4E 0x47)
                    // If we get UTF-8 replacement character (U+FFFD), use latin1 encoding
                    const firstCharCode = content.charCodeAt(0)
                    if (firstCharCode === 0xFFFD || firstCharCode === 0x89) {
                        // Raw binary data
                        fileData = Buffer.from(content, 'latin1')
                    } else {
                        // Assume base64 encoded
                        fileData = Buffer.from(content, 'base64')
                    }
                } else if (Buffer.isBuffer(content)) {
                    fileData = content
                } else {
                    fileData = Buffer.from(String(content), 'latin1')
                }

                fs.writeFileSync(outputPath, fileData)
                console.log(`✅ Saved to: ${outputPath}`)
                downloadedFiles.push(outputPath)
            }
        }
    } catch (error) {
        console.log(`⚠️ Could not download files from sandbox: ${error}`)
    }

    return downloadedFiles
}

// Function to execute code using E2B Code Interpreter
async function codeInterpret(codeInterpreter: Sandbox, code: string): Promise<Result[]> {
    console.log('🔧 Running code interpreter...')

    const exec = await codeInterpreter.runCode(code, {
        onStderr: (msg: OutputMessage) => console.log('[stderr]', msg),
        onStdout: (stdout: OutputMessage) => console.log('[stdout]', stdout),
    })

    if (exec.error) {
        console.log('❌ Code Interpreter ERROR:', exec.error)
        throw new Error(exec.error.value)
    }
    return exec.results
}


// Function to chat with the AI model using Vercel AI SDK
async function chat(codeInterpreter: Sandbox, userMessage: string): Promise<Result[]> {
    console.log(`\n${'='.repeat(60)}\n📝 User Message: ${userMessage}\n${'='.repeat(60)}`)

    try {
        const { text: response } = await generateText({
            model: openai(MODEL_NAME),
            system: SYSTEM_PROMPT,
            prompt: userMessage,
        })

        console.log('\n🤖 Model response:')
        console.log(response)

        // Extract Python code from markdown code blocks
        const codeMatch = response.match(/```python\n([\s\S]*?)\n```/)
        if (codeMatch && codeMatch[1]) {
            const code = codeMatch[1]
            console.log('\n💻 CODE TO EXECUTE:')
            console.log(code)
            console.log('─'.repeat(60))
            const codeInterpreterResults = await codeInterpret(codeInterpreter, code)
            return codeInterpreterResults
        } else {
            console.log('⚠️ No Python code block found in response')
            return []
        }
    } catch (error) {
        console.error('❌ Error during API call:', error)
        throw error
    }
}


async function run() {
    const codeInterpreter = await Sandbox.create()
    // Let the model do the task
    try {
        console.log(`📁 Output directory: ${outputDir}\n`)

        const codeInterpreterResults = await chat(
            codeInterpreter,
            requestUser
        )
        console.log('codeInterpreterResults:', codeInterpreterResults)

        const result = codeInterpreterResults[0]
        console.log('Result object:', result)

        if (result && result.png) {
            const outputPath = path.join(outputDir, 'image_1.png')
            fs.writeFileSync(outputPath, Buffer.from(result.png, 'base64'))
            console.log(`✅ Saved image_1.png to ${outputPath}`)
        } else {
            console.log('⚠️ No PNG data available from result object.')
            // Try downloading files from sandbox instead
            console.log('📥 Attempting to download files from sandbox...')
            const downloadedFiles = await downloadSandboxFiles(codeInterpreter)
            if (downloadedFiles.length === 0) {
                console.log('No files were downloaded.')
                return
            }
        }

        const codeInterpreterResults2 = await chat(
            codeInterpreter,
            'Based on the height distribution chart shown, what is the name of this statistical distribution? Show me the distribution function.'
        )
        console.log('codeInterpreterResults:', codeInterpreterResults2)

        const result2 = codeInterpreterResults2[0]
        console.log('Result object:', result2)

        if (result2 && result2.png) {
            const outputPath = path.join(outputDir, 'image_2.png')
            fs.writeFileSync(outputPath, Buffer.from(result2.png, 'base64'))
            console.log(`✅ Saved image_2.png to ${outputPath}`)
        } else {
            console.log('⚠️ No PNG data available for second result.')
            // Try downloading files from sandbox instead
            console.log('📥 Attempting to download files from sandbox...')
            await downloadSandboxFiles(codeInterpreter)
        }

        console.log(`\n🎉 All output files saved to: ${outputDir}`)
    } catch (error) {
        console.error('An error occurred:', error)
        throw error;
    } finally {
        await codeInterpreter.kill()
    }

}

run()