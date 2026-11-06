import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {desktopInstaller} from '../src/lib/desktop-download.ts'

test('installer download pins the filename, size and checksum and refuses wrong versions or tampering',async()=>{
  const directory=await mkdtemp(path.join(tmpdir(),'lumyn-installer-test-')),filename='Lumyn-Setup-0.1.0.exe',file=path.join(directory,filename)
  const bytes=Buffer.from('MZ-test-installer'),metadata={version:'0.1.0',filename,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}
  try{
    await writeFile(file,bytes)
    const options={directory,metadata},result=await desktopInstaller('0.1.0',options)
    assert.deepEqual(result.bytes,bytes);assert.equal(result.headers['Content-Length'],String(bytes.length));assert.match(result.headers['Content-Disposition'],/attachment/)
    assert.equal(await desktopInstaller('9.9.9',options),null)
    await writeFile(file,Buffer.from('MZ-evil-installer'))
    assert.equal(await desktopInstaller('0.1.0',options),null)
    assert.equal(await desktopInstaller(null,{directory,metadata:{...metadata,filename:'../private.key'}}),null)
  }finally{await unlink(file);await rmdir(directory)}
})
