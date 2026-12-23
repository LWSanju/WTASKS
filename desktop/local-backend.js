// WTASKS local backend launcher (Windows desktop).
const fs = require('fs')
const path = require('path')
const net = require('net')
const crypto = require('crypto')
const http = require('http')
const {spawn} = require('child_process')

const port = 3456
let child = null
let stopping = false

function portFree() {
	return new Promise((resolve, reject) => {
		const server = net.createServer()
		server.once('error', reject)
		server.listen(port, '127.0.0.1', () => server.close(resolve))
	})
}

function probe() {
	return new Promise(resolve => {
		const req = http.get(`http://127.0.0.1:${port}/api/v1/info`, res => {
			res.resume()
			resolve(res.statusCode === 200)
		})
		req.setTimeout(1000, () => req.destroy())
		req.on('error', () => resolve(false))
	})
}

async function start(app) {
	stopping = false
	const data = path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'WTASKS')
	fs.mkdirSync(data, {recursive: true})
	const configPath = path.join(data, 'config.json')
	const exe = app.isPackaged
		? path.join(process.resourcesPath, 'backend', 'WTASKS-server.exe')
		: path.join(__dirname, 'backend', 'WTASKS-server.exe')
	if (!fs.existsSync(exe)) throw new Error(`Backend missing: ${exe}`)
	try {
		await portFree()
	} catch {
		throw new Error(`Local port ${port} is already in use. Close the other WTASKS backend and try again.`)
	}
	if (!fs.existsSync(configPath)) {
		const config = {
			service: {
				interface: `127.0.0.1:${port}`,
				publicurl: `http://127.0.0.1:${port}/`,
				rootpath: data,
				secret: crypto.randomBytes(32).toString('hex'),
				enableregistration: true
			},
			database: {type: 'sqlite', path: path.join(data, 'wtasks.db')},
			files: {type: 'local', basepath: path.join(data, 'files')},
			auth: {local: {enabled: true}},
			log: {standard: true}
		}
		fs.writeFileSync(configPath, JSON.stringify(config, null, 2), {flag: 'wx'})
	}
	const env = {...process.env}
	// Do not inherit backend configuration overrides from the development shell.
	for (const key of Object.keys(env)) {
		if (key.toUpperCase().startsWith('VIKUNJA_')) delete env[key]
	}
	child = spawn(exe, ['--config', configPath, 'web'], {
		cwd: data, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
	})
	let failure = null
	let output = ''
	const remember = chunk => {
		const text = chunk.toString()
		output = (output + text).slice(-4000)
		console.log('[WTASKS backend]', text.trimEnd())
	}
	child.stdout.on('data', remember)
	child.stderr.on('data', remember)
	child.on('error', err => { failure = err.message })
	child.on('exit', (code, signal) => {
		if (!stopping) failure = `Backend exited (${code ?? signal}). ${output}`
	})
	const deadline = Date.now() + 45000
	while (Date.now() < deadline) {
		if (failure) throw new Error(failure)
		if (await probe()) {
			if (failure) throw new Error(failure)
			return
		}
		await new Promise(resolve => setTimeout(resolve, 300))
	}
	stop()
	throw new Error(`Backend did not become ready. ${output}`)
}

function stop() {
	stopping = true
	if (child && child.exitCode === null && !child.killed) child.kill()
	child = null
}

module.exports = {start, stop}
