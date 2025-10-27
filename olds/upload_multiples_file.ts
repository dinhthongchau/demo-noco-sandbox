import { Sandbox } from '@e2b/code-interpreter'

import * as fs from 'fs'
import 'dotenv/config'
// Read local file relative to the current working directory
const fileA = fs.readFileSync('test.png')
const fileB = fs.readFileSync('audio.mp3')

const sbx = await Sandbox.create()
// Upload file A to the sandbox to absolute path '/home/user/my-file-a'
await sbx.files.write('/home/user/my-file-a', fileA.buffer.slice(fileA.byteOffset, fileA.byteOffset + fileA.byteLength))
// Upload file B to the sandbox to absolute path '/home/user/my-file-b'
await sbx.files.write('/home/user/my-file-b', fileB.buffer.slice(fileB.byteOffset, fileB.byteOffset + fileB.byteLength))