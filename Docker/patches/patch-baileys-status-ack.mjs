import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const EXPECTED_VERSION = '7.0.0-rc.9'
const baileysRoot = process.argv[2] || '/evolution/node_modules/baileys'
const packageJsonPath = path.join(baileysRoot, 'package.json')
const messagesRecvPath = path.join(baileysRoot, 'lib/Socket/messages-recv.js')

const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
if (pkg.version !== EXPECTED_VERSION) {
  console.error(`Baileys ${pkg.version} não é ${EXPECTED_VERSION}. O patch não foi aplicado.`)
  process.exit(1)
}

const source = fs.readFileSync(messagesRecvPath, 'utf8')
if (source.includes("ws.on('CB:status'")) {
  console.log('CB:status já está presente. Nada a fazer.')
  process.exit(0)
}

const offlineMap = `    const makeOfflineNodeProcessor = () => {
        const nodeProcessorMap = new Map([
            ['message', handleMessage],
            ['call', handleCall],
            ['receipt', handleReceipt],
            ['notification', handleNotification]
        ]);`

const offlineMapPatched = `    const handleStatus = async (node) => {
        try {
            await sendMessageAck(node);
        }
        catch (error) {
            onUnexpectedError(error, 'acking status stanza');
        }
    };
    const makeOfflineNodeProcessor = () => {
        const nodeProcessorMap = new Map([
            ['message', handleMessage],
            ['call', handleCall],
            ['receipt', handleReceipt],
            ['notification', handleNotification],
            ['status', handleStatus]
        ]);`

const socketHandler = `    ws.on('CB:notification', async (node) => {
        await processNode('notification', node, 'handling notification', handleNotification);
    });
    ws.on('CB:ack,class:message', (node) => {`

const socketHandlerPatched = `    ws.on('CB:notification', async (node) => {
        await processNode('notification', node, 'handling notification', handleNotification);
    });
    ws.on('CB:status', async (node) => {
        await processNode('status', node, 'handling status', handleStatus);
    });
    ws.on('CB:ack,class:message', (node) => {`

function replaceOnce(text, from, to, label) {
  const count = text.split(from).length - 1
  if (count !== 1) {
    console.error(`Âncora "${label}" encontrada ${count} vezes.`)
    process.exit(1)
  }
  return text.replace(from, to)
}

let patched = replaceOnce(source, offlineMap, offlineMapPatched, 'nodeProcessorMap')
patched = replaceOnce(patched, socketHandler, socketHandlerPatched, 'CB:notification')

fs.writeFileSync(messagesRecvPath, patched)
execFileSync(process.execPath, ['--check', messagesRecvPath], { stdio: 'inherit' })
console.log(`Status ack aplicado em Baileys ${pkg.version}.`)
