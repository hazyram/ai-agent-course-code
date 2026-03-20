import 'dotenv/config'
import 'cheerio'
import { CheerioWebBaseLoader } from '@langchain/community/document_loaders/web/cheerio'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'

const cheerioLoader = new CheerioWebBaseLoader(
  'https://juejin.cn/post/7233327509919547452',
  {
    selector: '.main-area p', // 用 loader 加载网页，取出 .main-area 下所有 p 标签的内容
  },
)

const documents = await cheerioLoader.load()

// 分割文档
const textSplitter = new RecursiveCharacterTextSplitter({
  chunkSize: 400, // 每个分块的字符数
  chunkOverlap: 50, // 分块之间的重叠字符数
  separators: ['。', '！', '？'], // 分割符，优先使用段落分割
})

const splitDocuments = await textSplitter.splitDocuments(documents)

console.log(splitDocuments);
