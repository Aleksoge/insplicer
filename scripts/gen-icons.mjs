// Генерация иконок приложения из resources/icon-source.png.
// Запуск: npm run gen:icons
import Jimp from 'jimp'
import pngToIco from 'png-to-ico'
import { writeFileSync, mkdirSync } from 'node:fs'

const SRC = 'resources/icon-source.png'
mkdirSync('resources', { recursive: true })
mkdirSync('build', { recursive: true })

const png = (size) => Jimp.read(SRC).then((img) => img.contain(size, size).getBufferAsync(Jimp.MIME_PNG))

// .ico для Windows (electron-builder build/icon.ico) — несколько размеров
const icoSizes = [16, 24, 32, 48, 64, 128, 256]
const icoBuffers = await Promise.all(icoSizes.map(png))
writeFileSync('build/icon.ico', await pngToIco(icoBuffers))

// 512px PNG: иконка окна (resources) + база для linux/mac (build)
const big = await png(512)
writeFileSync('resources/icon.png', big)
writeFileSync('build/icon.png', big)

console.log('Иконки сгенерированы: build/icon.ico, build/icon.png, resources/icon.png')
