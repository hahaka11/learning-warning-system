<template>
  <div class="dashboard">
  <!-- ===================== 1. 顶部统计卡片（Overview） ===================== -->
  <el-row :gutter="20">
    <el-col :span="6">
      <StatCard label="学生总数" :value="totalStudents" />
    </el-col>
    <el-col :span="6">
      <StatCard label="高风险学生数" :value="highRiskCount" />
    </el-col>
    <el-col :span="6">
      <StatCard label="中风险学生数" :value="midRiskCount" />
    </el-col>
    <el-col :span="6">
      <StatCard label="低风险学生数" :value="lowRiskCount" />
    </el-col>
  </el-row>

  <!-- ===================== 2. 风险总览（Distribution） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="12">
      <ChartCard title="学业预警等级分布">
        <div ref="warningChart" class="chart"></div>
      </ChartCard>
    </el-col>

    <el-col :span="12">
      <ChartCard title="学习行为强度分层分布">
        <div ref="clicksDistChart" class="chart"></div>
      </ChartCard>
    </el-col>
  </el-row>

  <!-- ===================== 3. 行为结构 & 行为质量（Structure & Quality） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="12">
      <ChartCard title="学习资源类型分布">
        <div ref="activityTreemapChart" class="chart"></div>
      </ChartCard>
    </el-col>

    <el-col :span="12">
      <ChartCard title="不同预警等级的平均活跃天数">
        <div ref="activeDaysChart" class="chart"></div>
      </ChartCard>
    </el-col>
  </el-row>

  <!-- ===================== 4. 行为稳定性 & 整体活跃度（Quality & Trend） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="12">
      <ChartCard title="不同学业风险等级学生的学习行为稳定性">
        <div ref="stabilityChart" class="chart"></div>
      </ChartCard>
    </el-col>

    <el-col :span="12">
      <ChartCard title="整体学习活跃度趋势">
        <div ref="courseTrendChart" class="chart"></div>
      </ChartCard>
    </el-col>
  </el-row>

  <!-- ===================== 5. 行为—风险关联（Relation） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="24">
      <ChartCard title="学习行为强度与学业预警等级关系">
        <div ref="relationChart" class="chart"></div>
      </ChartCard>
    </el-col>
  </el-row>

  <!-- ===================== 6. 过程型分析（Process / Sankey） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="24">
      <ChartCard title="学业风险等级转移路径">
        <div ref="riskSankeyChart" class="chart"></div>
      </ChartCard>
    </el-col>
  </el-row>

  <!-- ===================== 7. 行为演化分析（Evolution of Behavior / Heatmap） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="24">
      <el-card shadow="hover">
        <h3>学习资源类型使用演化</h3>
        <div ref="activityHeatmapChart" style="height: 360px"></div>
      </el-card>
    </el-col>
  </el-row>

  <!-- ===================== 8.学业风险趋势与演化（Time Series） ===================== -->
  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="24">
      <el-card shadow="hover">
        <h3>学业风险等级演化分析</h3>
        <div ref="riskEvolutionChart" style="height: 320px"></div>
      </el-card>
    </el-col>
  </el-row>
</div>

</template>

<script setup>
/**
 * Dashboard.vue（学业预警可视化总览）最终版
 * --------------------------------------------------
 * 模块结构：
 * 1) 风险分布（饼图）
 * 2) 行为强度分层分布（区间柱状）
 * 3) 资源类型结构（Treemap：风险×activity_type）
 * 4) 平均活跃天数（柱状）
 * 5) 行为稳定性（箱线图）
 * 6) 整体学习趋势（按周折线）
 * 7) 风险—行为关系（均值散点示意）
 * 8) 过程型风险（Sankey：前期→后期）
 * 9) 高风险趋势 + 风险演化（时间序列）
 * 10) 学习资源类型使用演化（堆叠面积图三联：低/中/高）
 *
 * 性能策略（稳且丝滑）：
 * - ECharts 实例复用
 * - 首屏只画关键图，其他异步回来再画
 * - resize 防抖，避免 `[ECharts] resize should not be called during main process`
 */

import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import axios from 'axios'
import * as echarts from 'echarts'

import StatCard from '../components/StatCard.vue'
import ChartCard from '../components/ChartCard.vue'

// 统计指标 
const totalStudents = ref(0)
const highRiskCount = ref(0)
const midRiskCount = ref(0)
const lowRiskCount = ref(0)

//  行为均值 / 关系（均值示意） 
const behaviorData = ref({
  active_days: [], // [low, middle, high]
  relation: []     // [[avg_clicks, yIndex], ...]（均值示意，用 behavior-risk 的 avg_clicks）
})

//  趋势 / 演化 
const trendData = ref({ weeks: [], counts: [] })
const evolutionData = ref({ weeks: [], low: [], middle: [], high: [] })

//  分层分布 / 整体趋势 
const clicksDistData = ref([]) // [{name,value},...]
const courseTrendData = ref({ weeks: [], avg_clicks: [] })

// Sankey 
const sankeyData = ref({ nodes: [], links: [] })

//箱线图数据（后端返回数组） 
const stabilityRaw = ref({ low: [], middle: [], high: [] })

//  Treemap 数据 
const activityTreemapData = ref({ low: [], middle: [], high: [] })

// ===================== DOM refs =====================
const warningChart = ref(null)
const clicksDistChart = ref(null)
const activityTreemapChart = ref(null)
const activeDaysChart = ref(null)
const stabilityChart = ref(null)
const courseTrendChart = ref(null)
const relationChart = ref(null)
const riskSankeyChart = ref(null)
const riskTrendChart = ref(null)
const riskEvolutionChart = ref(null)
const activityHeatmapChart = ref(null) 

// ===================== ECharts 实例缓存 =====================
let warningInstance = null
let clicksDistInstance = null
let activityTreemapInstance = null
let activeDaysInstance = null
let stabilityInstance = null
let courseTrendInstance = null
let relationInstance = null
let riskSankeyInstance = null
let riskTrendInstance = null
let riskEvolutionInstance = null
let activityHeatmapInstance = null 

// ===================== 通用配置 =====================
const baseTooltipAxis = {
  tooltip: {
    trigger: 'axis',
    axisPointer: {
      type: 'shadow',
      shadowStyle: { opacity: 0.15 }
    }
  }
}

const baseEmphasis = {
  emphasis: { focus: 'series' }
}

const riskColors = {
  low: '#5B8FF9',     // 蓝：低风险
  middle: '#F6BD16',  // 黄：中风险
  high: '#E8684A'     // 红：高风险
}

// ===================== 接口请求 =====================
const loadRiskDistribution = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/warning-distribution')
  lowRiskCount.value = 0
  midRiskCount.value = 0
  highRiskCount.value = 0
  data.forEach(item => {
    if (item.level === 0) lowRiskCount.value = item.count
    if (item.level === 1) midRiskCount.value = item.count
    if (item.level === 2) highRiskCount.value = item.count
  })
}

const loadSummaryData = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/overview')
  totalStudents.value = data.total_students
}

const loadBehaviorData = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/warning/behavior-risk')
  behaviorData.value = {
    active_days: [data.low.active_days, data.middle.active_days, data.high.active_days],
    relation: [
      [data.low.avg_clicks, 0],
      [data.middle.avg_clicks, 1],
      [data.high.avg_clicks, 2]
    ]
  }
}

const loadClicksDistribution = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/clicks-distribution')
  clicksDistData.value = data
}

const loadCourseTrend = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/course-activity-trend')
  courseTrendData.value = data
}

const loadRiskSankey = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/risk-transition-sankey')
  sankeyData.value = data
}

const loadRiskTrend = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/risk-trend')
  trendData.value = data
}

const loadRiskEvolution = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/risk-evolution')
  evolutionData.value = data
}

const loadBehaviorStability = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/behavior-stability')
  stabilityRaw.value = data
  return data
}

const loadActivityTreemap = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/activity-type-treemap')
  activityTreemapData.value = data
  return data
}

const loadActivityTypeTrend = async () => {
  const { data } = await axios.get('http://127.0.0.1:5000/api/viz/activity-type-trend')
  return data
}


// ===================== 图表渲染 =====================

// 1) 风险分布饼图
const renderWarningChart = () => {
  if (!warningChart.value) return
  if (!warningInstance) warningInstance = echarts.init(warningChart.value)

  warningInstance.setOption({
    tooltip: { trigger: 'item' },
    legend: { bottom: 10 },
    series: [{
      type: 'pie',
      radius: ['40%', '65%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      emphasis: { scale: true, scaleSize: 10 },
      data: [
        { value: lowRiskCount.value, name: '低风险', itemStyle: { color: riskColors.low } },
        { value: midRiskCount.value, name: '中风险', itemStyle: { color: riskColors.middle } },
        { value: highRiskCount.value, name: '高风险', itemStyle: { color: riskColors.high } }
      ]
    }]
  }, true)
}

// 2) 行为强度分层分布（区间柱状）
const renderClicksDistributionChart = () => {
  if (!clicksDistChart.value) return
  if (!clicksDistInstance) clicksDistInstance = echarts.init(clicksDistChart.value)

  const x = clicksDistData.value.map(i => i.name)
  const y = clicksDistData.value.map(i => i.value)

  const levelColor = {
    '低': riskColors.low,
    '中': riskColors.middle,
    '较高': riskColors.high,
    '高': riskColors.high
  }

  clicksDistInstance.setOption({
    ...baseTooltipAxis,
    grid: { left: '10%', right: '6%', bottom: '12%', containLabel: true },
    xAxis: {
      type: 'category',
      data: x,
      name: '强度',
      axisTick: { alignWithLabel: true }
    },
    yAxis: { type: 'value', name: '学生人数' },
    series: [{
      type: 'bar',
      barWidth: '50%',
      data: x.map((name, idx) => ({
        value: y[idx],
        itemStyle: { color: levelColor[name] || '#999' }
      }))
    }]
  }, true)
}

// 3) Treemap（风险 × activity_type）
const renderActivityTreemapChart = () => {
  if (!activityTreemapChart.value) return
  if (!activityTreemapInstance) {
    activityTreemapInstance = echarts.init(activityTreemapChart.value)
  }

  const data = [
    {
      name: '低风险',
      itemStyle: { color: riskColors.low },
      children: (activityTreemapData.value.low || []).map(i => ({ name: i.name, value: i.value }))
    },
    {
      name: '中风险',
      itemStyle: { color: riskColors.middle },
      children: (activityTreemapData.value.middle || []).map(i => ({ name: i.name, value: i.value }))
    },
    {
      name: '高风险',
      itemStyle: { color: riskColors.high },
      children: (activityTreemapData.value.high || []).map(i => ({ name: i.name, value: i.value }))
    }
  ]

  activityTreemapInstance.setOption({
    tooltip: {
      formatter: (p) => {
        if (!p.treePathInfo || p.treePathInfo.length < 2) return p.name
        const risk = p.treePathInfo[1]?.name || ''
        return `${risk}<br/>${p.name}<br/>点击量：${p.value}`
      }
    },
    series: [{
      type: 'treemap',
      data,
      roam: false,
      nodeClick: 'zoomToNode',
      breadcrumb: { show: false },
      label: {
        show: true,
        formatter: (p) => {
          const name = p.name || ''
          return name.length > 10 ? name.slice(0, 10) + '…' : name
        }
      },
      upperLabel: { show: true, height: 26 },
      itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 },
      levels: [
        { itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 }, upperLabel: { show: true } },
        { itemStyle: { borderColor: '#fff', borderWidth: 1, gapWidth: 1 }, label: { show: true } }
      ]
    }]
  }, true)
}

// 4) 平均活跃天数（柱状）
const renderActiveDaysChart = () => {
  if (!activeDaysChart.value) return
  if (!activeDaysInstance) activeDaysInstance = echarts.init(activeDaysChart.value)

  activeDaysInstance.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: '10%', right: '6%', bottom: '12%', containLabel: true },
    xAxis: { type: 'category', data: ['低风险', '中风险', '高风险'] },
    yAxis: { type: 'value', name: '平均活跃天数' },
    series: [{
      ...baseEmphasis,
      type: 'bar',
      barWidth: '45%',
      data: [
        { value: behaviorData.value.active_days[0], itemStyle: { color: riskColors.low } },
        { value: behaviorData.value.active_days[1], itemStyle: { color: riskColors.middle } },
        { value: behaviorData.value.active_days[2], itemStyle: { color: riskColors.high } }
      ]
    }]
  }, true)
}

// 5) 不同学业风险等级学生的学习行为稳定性(箱线图)
const renderStabilityChart = (stabilityData) => {
  if (!stabilityInstance) {
    stabilityInstance = echarts.init(stabilityChart.value)
  }
  stabilityInstance.setOption({
    tooltip: {
      trigger: 'item',
      formatter: (param) => {
        const v = param.data?.value
        if (!v) return ''
        return `
          ${param.name}<br/>
          上四分位：${v[4]}<br/>
          中位数：${v[3]}<br/>
          下四分位：${v[2]}
        `
      }
    },
    grid: {
      left: '10%',
      right: '10%',
      top: '18%',
      bottom: '18%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: ['低风险', '中风险', '高风险'],
      name: '学业风险等级',
      nameLocation: 'middle',
      nameGap: 35,
      axisTick: { alignWithLabel: true }
    },
    yAxis: {
      type: 'value',
      name: '学习行为波动性（周点击量标准差）'
    },
    series: [
      {
        name: '稳定性箱线图',
        type: 'boxplot',
        boxWidth: [24, 50],
        itemStyle: { color: 'transparent', borderWidth: 2 },
        data: [
          { name: '低风险', value: stabilityData.low, itemStyle: { borderColor: riskColors.low } },
          { name: '中风险', value: stabilityData.middle, itemStyle: { borderColor: riskColors.middle } },
          { name: '高风险', value: stabilityData.high, itemStyle: { borderColor: riskColors.high } }
        ]
      }
    ]
  }, true)
}

// 6) 整体学习趋势（按周折线）
const renderCourseTrendChart = () => {
  if (!courseTrendChart.value) return
  if (!courseTrendInstance) courseTrendInstance = echarts.init(courseTrendChart.value)

  courseTrendInstance.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: '10%', right: '6%', bottom: '12%', containLabel: true },
    xAxis: { type: 'category', data: courseTrendData.value.weeks, name: '周' },
    yAxis: { type: 'value', name: '周均点击量' },
    series: [{
      ...baseEmphasis,
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 7,
      lineStyle: { width: 3, color: riskColors.low },
      data: courseTrendData.value.avg_clicks
    }]
  }, true)
}

// 7) 关系散点（均值示意）
const renderRelationChart = () => {
  if (!relationChart.value) return
  if (!relationInstance) relationInstance = echarts.init(relationChart.value)

  relationInstance.setOption({
    tooltip: {
      trigger: 'item',
      formatter: params => {
        const riskMap = ['低风险', '中风险', '高风险']
        return `<b>${riskMap[params.seriesIndex]}</b><br/>平均点击量：${params.data[0]}`
      }
    },
    grid: { left: '10%', right: '6%', bottom: '12%', containLabel: true },
    xAxis: { name: '平均点击量' },
    yAxis: { type: 'category', data: ['低风险', '中风险', '高风险'] },
    series: [
      { name: '低风险', type: 'scatter', symbolSize: 14, itemStyle: { color: riskColors.low }, data: [behaviorData.value.relation[0]] },
      { name: '中风险', type: 'scatter', symbolSize: 14, itemStyle: { color: riskColors.middle }, data: [behaviorData.value.relation[1]] },
      { name: '高风险', type: 'scatter', symbolSize: 14, itemStyle: { color: riskColors.high }, data: [behaviorData.value.relation[2]] }
    ]
  }, true)
}

// 8) Sankey
const renderRiskSankey = () => {
  if (!riskSankeyChart.value) return
  if (!riskSankeyInstance) riskSankeyInstance = echarts.init(riskSankeyChart.value)

  const colorMap = {
    '低风险': riskColors.low,
    '中风险': riskColors.middle,
    '高风险': riskColors.high
  }

  const coloredNodes = (sankeyData.value.nodes || []).map(node => {
    let color = '#999'
    if (node.name.includes('低风险')) color = colorMap['低风险']
    else if (node.name.includes('中风险')) color = colorMap['中风险']
    else if (node.name.includes('高风险')) color = colorMap['高风险']
    return { ...node, itemStyle: { color } }
  })

  riskSankeyInstance.setOption({
    tooltip: {
      trigger: 'item',
      formatter: (params) => {
        if (params.dataType === 'edge') {
          return `${params.data.source} → ${params.data.target}<br/>人数：${params.data.value}`
        }
        return params.name
      }
    },
    series: [{
      type: 'sankey',
      left: '12%',
      right: '12%',
      top: '10%',
      bottom: '10%',
      nodeWidth: 20,
      nodeGap: 16,
      data: coloredNodes,
      links: sankeyData.value.links || [],
      emphasis: { focus: 'adjacency' },
      lineStyle: { color: 'source', opacity: 0.45, curveness: 0.5 },
      label: { color: '#333', fontSize: 13 }
    }]
  }, true)
}

// 9) 资源类型使用演化（堆叠面积图，低/中/高 三联图）
const renderActivityTypeStackArea = (trendData) => {
  if (!activityHeatmapChart.value) return

  if (!activityHeatmapInstance) {
    activityHeatmapInstance = echarts.init(activityHeatmapChart.value)
  }
  activityHeatmapInstance.clear()

  const weeksRaw = trendData?.weeks || []
  const typesRaw = trendData?.types || []
  if (!weeksRaw.length || !typesRaw.length) return

  // 1) 过滤负周（W-4 等）
  const validIdx = []
  for (let i = 0; i < weeksRaw.length; i++) {
    const w = Number(weeksRaw[i])
    if (Number.isFinite(w) && w >= 0) validIdx.push(i)
  }
  if (!validIdx.length) return

  const weeks = validIdx.map(i => `W${weeksRaw[i]}`)
  const types = typesRaw.map(t => String(t))

  const pick = (arrLike) => validIdx.map(i => Number(arrLike?.[i] ?? 0))

  // 2) 每个风险层：{type -> [rawClicks...]}
  const buildLevelMatrix = (levelObj) => {
    const out = {}
    for (const t of types) {
      out[t] = pick(levelObj?.[t] || [])
    }
    return out
  }

  const lowM  = buildLevelMatrix(trendData.low)
  const midM  = buildLevelMatrix(trendData.middle)
  const highM = buildLevelMatrix(trendData.high)

  // 关键：不要“先 log 再堆叠”
  // 改成：堆叠原值，但用 log 轴显示（为避免 0，传 raw+1）
  const useLogAxis = true
  const toAxisValue = (raw) => (useLogAxis ? (Number(raw) + 1) : Number(raw))

  // 3) tooltip：从 p.data.dataRaw 取真实值（你之前写错成 p.dataRaw）
  const tooltipFmt = (params) => {
    if (!params?.length) return ''
    const week = params[0].axisValue
    let html = `<b>${week}</b><br/>`

    // 这里排序用真实值
    const sorted = [...params].sort((a, b) => {
      const ar = a?.data?.dataRaw ?? 0
      const br = b?.data?.dataRaw ?? 0
      return br - ar
    })

    // 显示前 8 个，避免太长
    const top = sorted.slice(0, 8)
    for (const p of top) {
      const raw = p?.data?.dataRaw ?? 0
      html += `${p.marker}${p.seriesName}：${raw}<br/>`
    }
    return html
  }

  // 4) 构造某个面板的 series（堆叠面积）
  const buildSeries = (matrix, gridIndex, xAxisIndex, yAxisIndex) => {
    return types.map((t) => {
      const rawArr = matrix[t] || []
      return {
        name: t,
        type: 'line',
        smooth: true,
        symbol: 'none',
        stack: `stack_${gridIndex}`,
        areaStyle: {},
        emphasis: { focus: 'series' },
        xAxisIndex,
        yAxisIndex,
        data: rawArr.map((raw) => ({
          value: toAxisValue(raw),  // yAxis 用的值（log 轴时=raw+1）
          dataRaw: raw              // tooltip 用的真实点击量
        }))
      }
    })
  }

  const interval = Math.max(1, Math.ceil(weeks.length / 8))

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line' },
      formatter: tooltipFmt
    },

    grid: [
      { left: '6%',  right: '70%', top: '18%', bottom: '14%' }, // 低
      { left: '37%', right: '37%', top: '18%', bottom: '14%' }, // 中
      { left: '70%', right: '6%',  top: '18%', bottom: '14%' }  // 高
    ],

    title: [
      { text: '低风险学生', left: '18%', top: '8%', textStyle: { fontSize: 13 } },
      { text: '中风险学生', left: '50%', top: '8%', textStyle: { fontSize: 13 } },
      { text: '高风险学生', left: '82%', top: '8%', textStyle: { fontSize: 13 } }
    ],

    legend: {
      type: 'scroll',
      top: 2,
      left: 'center',
      width: '92%'
    },

    xAxis: [
      { type: 'category', data: weeks, gridIndex: 0, name: '周', axisLabel: { interval } },
      { type: 'category', data: weeks, gridIndex: 1, name: '周', axisLabel: { interval } },
      { type: 'category', data: weeks, gridIndex: 2, name: '周', axisLabel: { interval } }
    ],

    yAxis: [
      useLogAxis
        ? { type: 'log', logBase: 10, min: 1, gridIndex: 0, name: 'log轴(点击量+1)' }
        : { type: 'value', gridIndex: 0, name: '点击量' },
      useLogAxis
        ? { type: 'log', logBase: 10, min: 1, gridIndex: 1, name: 'log轴(点击量+1)' }
        : { type: 'value', gridIndex: 1, name: '点击量' },
      useLogAxis
        ? { type: 'log', logBase: 10, min: 1, gridIndex: 2, name: 'log轴(点击量+1)' }
        : { type: 'value', gridIndex: 2, name: '点击量' }
    ],

    series: [
      ...buildSeries(lowM,  0, 0, 0),
      ...buildSeries(midM,  1, 1, 1),
      ...buildSeries(highM, 2, 2, 2)
    ]
  }

  activityHeatmapInstance.setOption(option, true)
  requestAnimationFrame(() => activityHeatmapInstance?.resize())
}

// 10) 风险演化（堆叠柱状）
const renderRiskEvolutionChart = () => {
  if (!riskEvolutionChart.value) return
  if (!riskEvolutionInstance) riskEvolutionInstance = echarts.init(riskEvolutionChart.value)

  riskEvolutionInstance.setOption({
    ...baseTooltipAxis,
    legend: { top: 10 },
    grid: { left: '10%', right: '6%', bottom: '12%', containLabel: true },
    xAxis: { type: 'category', data: evolutionData.value.weeks, name: '周' },
    yAxis: { type: 'value', name: '学生人数' },
    series: [
      { ...baseEmphasis, name: '低风险', type: 'bar', stack: 'risk', itemStyle: { color: riskColors.low }, data: evolutionData.value.low },
      { ...baseEmphasis, name: '中风险', type: 'bar', stack: 'risk', itemStyle: { color: riskColors.middle }, data: evolutionData.value.middle },
      { ...baseEmphasis, name: '高风险', type: 'bar', stack: 'risk', itemStyle: { color: riskColors.high }, data: evolutionData.value.high }
    ]
  }, true)
}

// ===================== resize 防抖 =====================
let resizeTimer = null
const handleResize = () => {
  if (resizeTimer) return
  resizeTimer = setTimeout(() => {
    warningInstance?.resize()
    clicksDistInstance?.resize()
    activityTreemapInstance?.resize()
    activeDaysInstance?.resize()
    stabilityInstance?.resize()
    courseTrendInstance?.resize()
    relationInstance?.resize()
    riskSankeyInstance?.resize()
    riskEvolutionInstance?.resize()
    activityHeatmapInstance?.resize()
    resizeTimer = null
  }, 120)
}

// ===================== 生命周期：分阶段加载与渲染 =====================
onMounted(async () => {
  window.addEventListener('resize', handleResize)

  // 第一阶段：数字/分布/均值准备（稳定优先）
  await loadSummaryData()
  await loadRiskDistribution()
  await loadBehaviorData()

  // 预取：并行拉数据（不阻塞首屏绘制）
  const clicksDistPromise = loadClicksDistribution()
  const stabilityPromise = loadBehaviorStability()
  const treemapPromise = loadActivityTreemap()

  // 第二阶段：首屏先画饼图（最快）
  requestAnimationFrame(() => {
    renderWarningChart()
  })

  // 分层分布：数据回来就画（更丝滑）
  clicksDistPromise
    .then(async () => {
      await nextTick()
      renderClicksDistributionChart()
    })
    .catch(() => {})

  // 第三阶段：均值/关系（轻量图）
  setTimeout(() => {
    renderActiveDaysChart()
    renderRelationChart()
  }, 180)

  // Treemap：数据回来再画（不挡前面的图）
  treemapPromise
    .then(async () => {
      await nextTick()
      renderActivityTreemapChart()
    })
    .catch(() => {})

  // 箱线图：数据回来再画（不挡首屏）
  stabilityPromise
    .then(async (raw) => {
      await nextTick()
      renderStabilityChart(raw)
    })
    .catch(() => {})

  // 第四阶段：整体趋势（按周折线）
  setTimeout(async () => {
    await loadCourseTrend()
    await nextTick()
    renderCourseTrendChart()
  }, 420)

  // 第五阶段：Sankey（过程型，稍后）
  setTimeout(async () => {
    await loadRiskSankey()
    await nextTick()
    renderRiskSankey()
  }, 780)

  // 第六阶段：行为演化（热力图）——你已单独成模块，建议比风险演化更早出现
  setTimeout(async () => {
    const heatData = await loadActivityTypeTrend()
    await nextTick()
   renderActivityTypeStackArea(heatData)

    // 保险：ElementPlus 布局偶发导致初始尺寸不准
    requestAnimationFrame(() => {
      activityHeatmapInstance?.resize()
    })
  }, 980)

  // 第七阶段：风险演化（最后收束）
  setTimeout(async () => {
    await loadRiskEvolution()
    await nextTick()
    renderRiskEvolutionChart()
  }, 1180)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)

  warningInstance?.dispose()
  clicksDistInstance?.dispose()
  activityTreemapInstance?.dispose()
  activeDaysInstance?.dispose()
  stabilityInstance?.dispose()
  courseTrendInstance?.dispose()
  relationInstance?.dispose()
  riskSankeyInstance?.dispose()
  riskEvolutionInstance?.dispose()
  activityHeatmapInstance?.dispose()

  warningInstance = null
  clicksDistInstance = null
  activityTreemapInstance = null
  activeDaysInstance = null
  stabilityInstance = null
  courseTrendInstance = null
  relationInstance = null
  riskSankeyInstance = null
  riskEvolutionInstance = null
  activityHeatmapInstance = null
})

</script>

<style scoped>
.dashboard {
  padding: 10px;
}

.chart {
  height: 300px;
}
</style>
