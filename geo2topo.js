import fs from 'node:fs';
import mapshaper from 'mapshaper';
import { parseArgs } from 'node:util';

/**
 * 日志工具：处理标准日志级别，不含表情符号
 */
const logger = {
    info: (msg) => console.log(`[INFO] ${msg}`),
    error: (msg) => console.error(`[ERROR] ${msg}`),
    debug: (msg) => console.log(`[DEBUG] ${msg}`)
};

// 1. 定义命令行选项
const options = {
    input: { type: 'string', short: 'i' },
    simplify: { type: 'string', short: 's' },
    output: { type: 'string', short: 'o' },
    verbose: { type: 'boolean', short: 'v' } // 可选：用于开启调试日志的开关
};

// 2. 解析并验证参数
let values;
try {
    const result = parseArgs({ options, allowPositionals: false });
    values = result.values;
} catch (err) {
    logger.error(`Failed to parse arguments: ${err.message}`);
    process.exit(1);
}

// 检查必需参数
const required = ['input', 'simplify', 'output'];
const missing = required.filter(key => !values[key]);

// 如果缺少参数，打印错误并显示用法后退出
if (missing.length > 0) {
    logger.error(`Missing required arguments: ${missing.join(', ')}`);
    console.log(`
Usage:
  node geo2topo.js -i <input_geojson> -s <simplify_rate> -o <output_js>

Example:
  node geo2topo.js -i japan.json -s 15% -o _japan_map.js
    `);
    process.exit(1);
}

const { input, simplify, output, verbose } = values;

if (verbose) {
    logger.debug(`Configuration: Input=${input}, Simplify=${simplify}, Output=${output}`);
}

// 3. 转换逻辑
// 构建 mapshaper 命令：输入文件 -> 抽稀 -> 导出为 topojson 格式
const cmd = `-i ${input} -simplify ${simplify} -o format=topojson`;

logger.info(`Starting conversion process for ${input}...`);

mapshaper.applyCommands(cmd, (err, mapData) => {
    if (err) {
        logger.error(`Mapshaper execution failed: ${err}`);
        process.exit(1);
    }

    // 检查 mapshaper 是否成功生成了内存文件数据
    if (!mapData || !mapData['output.json']) {
        logger.error('Failed to generate TopoJSON data from Mapshaper output');
        process.exit(1);
    }

    if (verbose) {
        logger.debug('Mapshaper command executed successfully. Wrapping data in JS variable.');
    }

    // 将生成的 TopoJSON 数据包装成全局变量，以便 Anki 直接调用
    const topoJsonContent = mapData['output.json'].toString();
    const finalContent = `var globalJapanData = ${topoJsonContent};`;

    // 4. 文件写入操作
    try {
        fs.writeFileSync(output, finalContent);
        const fileSizeKB = (finalContent.length / 1024).toFixed(2);
        logger.info(`Successfully converted and saved to ${output}`);
        logger.info(`Final file size: ${fileSizeKB} KB`);
    } catch (fsErr) {
        logger.error(`File system write error: ${fsErr.message}`);
        process.exit(1);
    }
});