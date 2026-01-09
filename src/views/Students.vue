<template>
  <el-card shadow="hover">

    <!-- ===================== 顶部操作区 ===================== -->
    <el-row :gutter="20" style="margin-bottom: 16px">
      <el-col :span="8">
        <!-- 学号搜索 -->
        <el-input
          v-model="searchId"
          placeholder="请输入学生学号"
          clearable
          @clear="handleSearch"
          @keyup.enter="handleSearch"
        >
          <template #append>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
          </template>
        </el-input>
      </el-col>

      <el-col :span="6">
        <!-- 风险等级筛选 -->
        <el-select v-model="riskFilter" placeholder="风险等级" @change="handleSearch">
          <el-option label="全部学生" value="all" />
          <el-option label="高风险" value="2" />
          <el-option label="中风险" value="1" />
          <el-option label="低风险" value="0" />
        </el-select>
      </el-col>
    </el-row>

    <!-- ===================== 学生表格 ===================== -->
    <el-table
      :data="students"
      v-loading="loading"
      stripe
      style="width: 100%"
    >
      <el-table-column prop="student_id" label="学号" width="120" />
      <el-table-column prop="total_clicks" label="总点击数" />
      <el-table-column prop="active_days" label="活跃天数" />
      <el-table-column prop="avg_clicks" label="平均点击" />

      <el-table-column label="风险等级">
        <template #default="{ row }">
          <el-tag
            :type="row.warning_level === 2 ? 'danger' :
                   row.warning_level === 1 ? 'warning' : 'success'"
          >
            {{ riskText(row.warning_level) }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="100">
        <template #default="{ row }">
          <el-button size="small" type="primary" @click="showDetail(row)">
            详情
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- ===================== 分页 ===================== -->
    <el-pagination
      style="margin-top: 16px; text-align: right"
      background
      layout="prev, pager, next"
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      @current-change="handlePageChange"
    />

  </el-card>

  <!-- ===================== 学生详情弹窗 ===================== -->
  <el-dialog v-model="dialogVisible" title="学生学习行为分析" width="900px">
    <div v-if="studentDetail">
      <el-row :gutter="20">
        <el-col :span="12">
          <div id="lineChart" style="height: 300px"></div>
        </el-col>
        <el-col :span="12">
          <div id="radarChart" style="height: 300px"></div>
        </el-col>
      </el-row>

      <el-divider />

      <p><b>学号：</b>{{ studentDetail.student_id }}</p>
      <p><b>总点击数：</b>{{ studentDetail.total_clicks }}</p>
      <p><b>活跃天数：</b>{{ studentDetail.active_days }}</p>
      <p><b>平均点击：</b>{{ studentDetail.avg_clicks }}</p>
      <p><b>风险等级：</b>{{ riskText(studentDetail.warning_level) }}</p>
    </div>

    <div v-else>数据加载中...</div>
  </el-dialog>
</template>

<script setup>
import { ref, onMounted, nextTick, watch } from 'vue'
import axios from 'axios'
import * as echarts from 'echarts'


/* ===================== 表格 & 分页 ===================== */
const students = ref([])
const loading = ref(false)

const page = ref(1)
const pageSize = ref(10)
const total = ref(0)

/* ===================== 搜索 & 筛选 ===================== */
const searchId = ref('')
const riskFilter = ref('all')

/* ===================== 弹窗 ===================== */
const dialogVisible = ref(false)
const studentDetail = ref(null)

/* ===================== ECharts 实例（防止内存泄漏） ===================== */
let lineChartInstance = null
let radarChartInstance = null

// 弹窗关闭时销毁图表实例
watch(dialogVisible, (visible) => {
  if (!visible) {
    lineChartInstance?.dispose()
    radarChartInstance?.dispose()
    lineChartInstance = null
    radarChartInstance = null
  }
})

/* ===================== 加载学生列表 ===================== */
const loadStudents = async () => {
  loading.value = true
  try {
    const res = await axios.get(
      'http://127.0.0.1:5000/api/viz/student-list',
      {
        params: {
          page: page.value,
          page_size: pageSize.value,
          student_id: searchId.value || undefined,
          warning_level: riskFilter.value === 'all' ? undefined : riskFilter.value
        }
      }
    )

    students.value = res.data.data
    total.value = res.data.total

  } catch (err) {
    console.error('学生列表加载失败：', err)
    students.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/* ===================== 搜索 ===================== */
const handleSearch = () => {
  page.value = 1
  loadStudents()
}

/* ===================== 分页 ===================== */
const handlePageChange = (p) => {
  page.value = p
  loadStudents()
}

/* ===================== 学生详情 ===================== */
const showDetail = async (row) => {
  dialogVisible.value = true
  studentDetail.value = null

  const res = await axios.get(
    `http://127.0.0.1:5000/api/viz/student/${row.student_id}`
  )

  studentDetail.value = res.data
  await nextTick()
  renderLineChart(res.data)
  renderRadarChart(res.data)
}

/* ===================== 图表 ===================== */

// 折线图：学习行为趋势
const renderLineChart = (data) => {
  const dom = document.getElementById('lineChart')
  if (!dom) return

  if (!lineChartInstance) {
    lineChartInstance = echarts.init(dom)
  }

  lineChartInstance.setOption({
    title: {
      text: '学习行为趋势',
      left: 'center',
      top: 10
    },
    tooltip: {
      trigger: 'axis'
    },
    grid: {
      left: '8%',
      right: '6%',
      top: 60,
      bottom: 60,          // ✅ 明确给 x 轴名称留空间
      containLabel: true
    },
    xAxis: {
      type: 'category',
      name: '学习天数',
      nameLocation: 'middle', // ✅ 放在轴正中
      nameGap: 35,            // ✅ 与刻度的距离（关键）
      boundaryGap: false,
      axisLabel: {
        rotate: 0             // 如天数多可改为 30
      },
      data: data.daily_clicks.map(d => d.date)
    },
    yAxis: {
      type: 'value',
      name: '点击次数'
    },
    series: [
      {
        name: '点击量',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          width: 3
        },
        areaStyle: {
          opacity: 0.15
        },
        data: data.daily_clicks.map(d => d.clicks)
      }
    ]
  }, true)
}


// 雷达图：学习行为画像 
const renderRadarChart = (data) => {
  const dom = document.getElementById('radarChart')
  if (!dom) return

  // 实例复用，避免重复 init
  if (!radarChartInstance) {
    radarChartInstance = echarts.init(dom)
  }

  const option = {
    title: {
      text: '学习行为画像',
      left: 'center',
      top: 10
    },
    tooltip: {},
    radar: {
      center: ['50%', '58%'],
      radius: '65%',
      splitNumber: 5,
      indicator: [
        { name: '学习投入', max: 100 },
        { name: '持续性', max: 100 },
        { name: '稳定性', max: 100 },
        { name: '学业风险', max: 100 }
      ],
      axisName: {
        color: '#666'
      },
      splitLine: {
        lineStyle: {
          color: ['#ddd']
        }
      },
      splitArea: {
        areaStyle: {
          color: ['rgba(0,0,0,0.02)']
        }
      }
    },
    series: [
      {
        name: '学生画像',
        type: 'radar',
        symbol: 'circle',
        symbolSize: 6,
        areaStyle: {
          opacity: 0.25
        },
        lineStyle: {
          width: 2
        },
        data: [
          {
            value: [
              Math.min((data.total_clicks / 1000) * 100, 100),
              Math.min((data.active_days / 100) * 100, 100),
              Math.min((data.avg_clicks / 20) * 100, 100),
              (data.warning_level / 2) * 100
            ],
            name: '行为特征'
          }
        ]
      }
    ]
  }

  radarChartInstance.setOption(option, true)
}


/* ===================== 工具 ===================== */
const riskText = (level) => {
  return level === 2 ? '高风险' : level === 1 ? '中风险' : '低风险'
}

onMounted(loadStudents)
</script>

<style scoped>
p {
  margin: 6px 0;
}
</style>
