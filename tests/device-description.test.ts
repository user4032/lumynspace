import test from 'node:test'
import assert from 'node:assert/strict'
import {describeDevice} from '../src/lib/device-sessions'

test('device descriptions distinguish tablets, phones, desktops and browser brands without inventing unknown data',()=>{
  for(const [ua,kind,browser,os] of [
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 Edg/130.0','computer','edge','Windows'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/130.0 Mobile/15E148 Safari/604.1','phone','chrome','iOS'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1','tablet','safari','iOS'],
    ['Mozilla/5.0 (Linux; Android 14; SM-X200) Chrome/130.0 Safari/537.36 SamsungBrowser/26.0','tablet','samsung','Android'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel) Chrome/130.0 Mobile Safari/537.36','phone','chrome','Android'],
    ['Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0','computer','firefox','Linux'],
    ['node','other','other','Інша система'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/156.0 Safari/537.36 Edg/156.0 LumynDesktop/0.1.0','computer','lumyn','Windows'],
  ] as const){const result=describeDevice(ua);assert.equal(result.kind,kind);assert.equal(result.browser,browser);assert.equal(result.os,os)}
})
