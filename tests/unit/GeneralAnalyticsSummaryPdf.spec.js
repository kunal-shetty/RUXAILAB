import { nextTick, reactive } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { FirebaseFunctionsController } from '@/app/plugins/firebase/FirebaseFunctionsService'

const mockStore = reactive({
  state: {
    Tests: {
      Test: {
        testStructure: {
          preTest: [{ title: 'Country', selectionFields: ['Brazil', 'Spain'] }],
          postTest: [],
          userTasks: [{ taskName: 'Task 1' }],
        },
      },
    },
  },
  getters: {
    user: { id: 'owner', accessLevel: 1 },
    test: {
      id: 'study-1',
      testType: 'USER',
      testTitle: 'Checkout study',
      testAdmin: { userDocId: 'owner' },
      cooperators: [],
    },
    visibleUserAnswers: {
      u1: {
        fullName: 'Ana',
        preTestAnswer: [{ answer: 'Brazil' }],
        tasks: {},
      },
      u2: {
        fullName: 'Luis',
        preTestAnswer: [{ answer: 'Spain' }],
        tasks: {},
      },
    },
  },
})

jest.mock('vuex', () => ({ useStore: () => mockStore }))
jest.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))
jest.mock('vue-chartjs', () => ({ Bar: { render: () => null } }))
jest.mock('@/ux/UserTest/components/answers/AnswersTimeline.vue', () => ({
  name: 'AnswersTimeline',
  render: () => null,
}))
jest.mock('@/shared/utils/toast', () => ({ showError: jest.fn() }))
jest.mock('@/shared/services/auditTrailService', () => ({
  recordReportDownload: () => Promise.resolve(),
}))
jest.mock('@/app/plugins/firebase/FirebaseFunctionsService', () => ({
  FirebaseFunctionsController: { callHttpsCallableFunction: jest.fn() },
}))

const GeneralAnalytics =
  require('@/ux/UserTest/components/UnmoderatedTestAnalytics/GeneralAnalytics.vue').default

const downloadWith = async (applyFilter) => {
  const wrapper = shallowMount(GeneralAnalytics, {
    global: { mocks: { $t: (key) => key } },
  })
  applyFilter(wrapper.vm)
  await nextTick()
  await wrapper.vm.downloadPdfResume()
  await flushPromises()
  return FirebaseFunctionsController.callHttpsCallableFunction.mock.calls[0]
}

describe('GeneralAnalytics summary PDF', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    FirebaseFunctionsController.callHttpsCallableFunction.mockResolvedValue({
      data: { pdf: '' },
    })
    window.URL.createObjectURL = jest.fn(() => 'blob:summary')
    window.URL.revokeObjectURL = jest.fn()
    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
  })

  afterEach(() => jest.restoreAllMocks())

  it('asks for the whole study when no filter is on', async () => {
    expect(await downloadWith(() => {})).toEqual([
      'generateStudySummary',
      { studyId: 'study-1' },
    ])
  })

  it('asks only for the participants matching the search', async () => {
    const call = await downloadWith((vm) => {
      vm.searchTerm = 'luis'
    })
    expect(call[1]).toEqual({ studyId: 'study-1', participantIds: ['u2'] })
  })

  it('asks only for the participants matching a pre-test filter', async () => {
    const call = await downloadWith((vm) => vm.onFilterChange(0, ['Brazil']))
    expect(call[1]).toEqual({ studyId: 'study-1', participantIds: ['u1'] })
  })

  it('asks for nobody when the search matches nobody', async () => {
    const call = await downloadWith((vm) => {
      vm.searchTerm = 'nobody'
    })
    expect(call[1]).toEqual({ studyId: 'study-1', participantIds: [] })
  })
})
