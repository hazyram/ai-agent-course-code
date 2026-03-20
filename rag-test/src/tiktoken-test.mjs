import { getEncodingNameForModel, getEncoding } from 'js-tiktoken'

const modelName = 'gpt-4'
// gpt-4这个模型的编码名字
const encodingName = getEncodingNameForModel(modelName)
console.log(encodingName)

const enc = getEncoding(encodingName)
console.log('apple', enc.encode('apple').length)
console.log('pineapple', enc.encode('pineapple').length)
console.log('苹果', enc.encode('苹果').length)
console.log('吃饭', enc.encode('吃饭').length)
console.log('一二三', enc.encode('一二三').length)
