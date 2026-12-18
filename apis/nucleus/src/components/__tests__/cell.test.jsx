/* eslint-disable no-param-reassign */

/* eslint-disable no-import-assign */
import React from 'react';
import { create, act } from 'react-test-renderer';
import { createTheme, ThemeProvider, StyledEngineProvider } from '@nebula.js/ui/theme';
import Cell from '../Cell';
import * as useLayoutModule from '../../hooks/useLayout';
import * as useRectModule from '../../hooks/useRect';
import * as useObjectSelectionsModule from '../../hooks/useObjectSelections';
import * as LoadingModule from '../Loading';
import * as LongRunningQueryModule from '../LongRunningQuery';
import * as ErrorModule from '../Error';
import * as superNovaModule from '../Supernova';
import * as HeaderModule from '../Header';
import * as InstanceContextModule from '../../contexts/InstanceContext';
import * as useStylingModule from '../../hooks/useStyling';

describe('<Cell />', () => {
  let render;
  let renderer;
  let id = 0;
  let Loading;
  let LongRunningQuery;
  let CError;
  let Supernova;
  let useRect;
  let Header;
  let InstanceContext;
  let useLayout;
  let layout;
  let layoutState;
  let longrunning;
  let appLayout = {};
  let fakeElement;
  let defaultHalo;
  let defaultModel;
  let useObjectSelections;

  beforeEach(() => {
    // eslint-disable-next-line no-underscore-dangle
    global.__NEBULA_DEV__ = false;
    fakeElement = 'fakeElement';
    Loading = () => 'loading';
    LongRunningQuery = () => 'long-running-query';
    CError = () => 'error';
    Supernova = () => 'supernova';
    Header = () => 'Header';
    jest.useFakeTimers();
    Loading = jest.fn().mockImplementation(() => 'loading');
    LongRunningQuery = jest.fn().mockImplementation(() => 'long-running-query');
    CError = jest.fn().mockImplementation(() => 'error');
    Supernova = jest.fn().mockImplementation(() => 'supernova');
    Header = jest.fn().mockImplementation(() => 'Header');
    InstanceContext = React.createContext();
    appLayout = { foo: 'app-layout' };
    layout = { qSelectionInfo: {}, visualization: '', qInfo: { qId: 'id' } };
    layoutState = { validating: true, canCancel: false, canRetry: false };
    longrunning = { cancel: jest.fn(), retry: jest.fn() };
    useLayout = jest.fn().mockReturnValue([layout, layoutState, longrunning]);
    useRect = jest.fn().mockReturnValue([() => {}, { width: 300, height: 400 }]);
    const selections = 'selections';
    useObjectSelections = jest.fn().mockReturnValue([selections]);

    jest.spyOn(useLayoutModule, 'default').mockImplementation(useLayout);
    jest.spyOn(useLayoutModule, 'useAppLayout').mockImplementation(() => [appLayout]);
    jest.spyOn(useRectModule, 'default').mockImplementation(useRect); // jest.spyOn does not working for these
    jest.spyOn(useObjectSelectionsModule, 'default').mockImplementation(useObjectSelections);
    LoadingModule.default = Loading;
    LongRunningQueryModule.default = LongRunningQuery;
    ErrorModule.default = CError;
    superNovaModule.default = Supernova;
    HeaderModule.default = Header;
    InstanceContextModule.default = InstanceContext;

    useRect.mockReturnValue([() => {}, { width: 300, height: 400 }, fakeElement]);

    const addEventListener = jest.fn();
    const removeEventListener = jest.fn();
    global.window = {
      addEventListener,
      removeEventListener,
    };
    defaultModel = {
      id: ++id,
      on: jest.fn(),
      removeListener: jest.fn(),
      getLayout: jest.fn().mockReturnValue(
        new Promise(() => {
          // Do not resolve
        })
      ),
    };
    defaultHalo = {
      app: {
        id: 'app-id',
        getAppLayout: () => Promise.resolve(appLayout),
      },
      public: {
        nebbie: {},
      },
      types: {
        getSupportedVersion: jest.fn(),
      },
    };
    render = async ({
      model = {},
      app = {},
      nebbie = {},
      types = defaultHalo.types,
      initialSnOptions = {},
      onMount = jest.fn(),
      onReady = jest.fn(),
      theme = createTheme('dark'),
      cellRef,
      config = {},
      rendererOptions,
    } = {}) => {
      model = { ...defaultModel, ...model };
      const halo = {
        ...defaultHalo,
        ...app,
        public: { nebbie },
        config: { ...config },
        types,
      };

      await act(async () => {
        renderer = create(
          <StyledEngineProvider injectFirst>
            <ThemeProvider theme={theme}>
              <InstanceContext.Provider value={{ translator: { get: (s) => s, language: () => 'sv' } }}>
                <Cell
                  ref={cellRef}
                  halo={halo}
                  model={model}
                  initialSnOptions={initialSnOptions}
                  onMount={onMount}
                  onReady={onReady}
                  currentId="currentId"
                />
              </InstanceContext.Provider>
            </ThemeProvider>
          </StyledEngineProvider>,
          rendererOptions || null
        );
      });
    };
  });

  afterEach(() => {
    jest.useRealTimers();
    renderer.unmount();
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  test('should render version error', async () => {
    await render();
    const types = renderer.root.findAllByType(CError);
    expect(types).toHaveLength(1);
  });

  test('should call useObjectSelection with expected args', async () => {
    await render();
    expect(useObjectSelections).calledTwice;
    const [, , clickOutElementsFirstRender] = useObjectSelections.mock.calls[0];
    const [app, model, clickOutElements] = useObjectSelections.mock.calls[1];
    expect(app).toEqual(defaultHalo.app);
    expect(model).toEqual(defaultModel);
    expect(clickOutElements).toEqual(['#njs-cell-currentId', '.njs-action-toolbar-popover']);
    expect(clickOutElementsFirstRender).toEqual(['#njs-cell-currentId', '.njs-action-toolbar-popover']);
  });

  describe('sn', () => {
    test('should render loading', async () => {
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: () => new Promise(() => {}),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });
      act(() => jest.advanceTimersByTime(800));
      const ftypes = renderer.root.findAllByType(Loading);
      expect(ftypes).toHaveLength(1);
      expect(() => renderer.root.findByType(LongRunningQuery)).toThrow();
    });

    test('should not render long running', async () => {
      layoutState.validating = false;
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });
      act(() => jest.advanceTimersByTime(2100));
      const ftypes = renderer.root.findAllByType(LongRunningQuery);
      expect(ftypes).toHaveLength(0);
    });

    test('should render long running', async () => {
      layoutState.validating = true;
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });
      act(() => jest.advanceTimersByTime(2100));
      const ftypes = renderer.root.findAllByType(LongRunningQuery);
      expect(ftypes).toHaveLength(1);
      expect(() => renderer.root.findByType(Loading)).toThrow();
    });

    test('should render', async () => {
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });

      const ftypes = renderer.root.findAllByType(Supernova);
      expect(ftypes).toHaveLength(1);
    });

    test('should suppress frame styles when disableFrameStyles is enabled', async () => {
      jest.spyOn(useStylingModule, 'default').mockImplementation(({ disableFrameStyles }) => ({
        titleStyles: {},
        bgColor: 'white',
        bgImage: undefined,
        border: disableFrameStyles ? undefined : '1px solid red',
        borderRadius: disableFrameStyles ? '0px' : '12px',
        boxShadow: disableFrameStyles ? 'none' : '0 2px 4px black',
      }));

      await render({ initialSnOptions: { disableFrameStyles: true } });

      const cell = renderer.root.find((node) => node.props.id === 'njs-cell-currentId');
      expect(cell.props.style.border).toBeUndefined();
      expect(cell.props.style.borderRadius).toBe('0px');
      expect(cell.props.style.boxShadow).toBe('none');
      expect(useStylingModule.default).toHaveBeenCalledWith(expect.objectContaining({ disableFrameStyles: true }));
    });

    test('should preserve frame styles when disableFrameStyles is not enabled', async () => {
      jest.spyOn(useStylingModule, 'default').mockReturnValue({
        titleStyles: {},
        bgColor: 'white',
        bgImage: undefined,
        border: '1px solid red',
        borderRadius: '12px',
        boxShadow: '0 2px 4px black',
      });

      await render();

      const cell = renderer.root.find((node) => node.props.id === 'njs-cell-currentId');
      expect(cell.props.style.border).toBe('1px solid red');
      expect(cell.props.style.borderRadius).toBe('12px');
      expect(cell.props.style.boxShadow).toBe('0 2px 4px black');
      expect(useStylingModule.default).toHaveBeenCalledWith(expect.objectContaining({ disableFrameStyles: undefined }));
    });

    test('should render new type', async () => {
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
      };
      const sn1 = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockImplementation(({ name }) => ({
          supernova: async () => ({ create: () => (name === 'sn1' ? sn1 : sn) }),
        })),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });
      const renderedSn = renderer.root.findByType(Supernova);
      expect(renderedSn.props.sn).toEqual(sn);
      layout.visualization = 'sn1';
      await render({ types });
      const renderedSn1 = renderer.root.findByType(Supernova);
      expect(renderedSn1.props.sn).toEqual(sn1);
    });

    test('should render requirements', async () => {
      const localLayout = { visualization: 'sn', foo: { qDimensionInfo: [], qMeasureInfo: [] } };
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 1,
                    max: () => 1,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 1,
                    max: () => 1,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      const model = {
        getProperties: async () => {},
      };
      await render({ types, model });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(1);
      expect(ftypes[0].props.title).toBe('Visualization.Incomplete');
    });

    test('should not render requirements', async () => {
      const localLayout = { visualization: 'sn', title: 'foo', foo: { qDimensionInfo: [{}], qMeasureInfo: [{}] } };
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 1,
                    max: () => 1,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 1,
                    max: () => 1,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      const model = {
        getProperties: async () => {},
      };
      await render({ types, model });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(0);
      const renderedSn = renderer.root.findByType(Supernova);
      expect(renderedSn.props.sn).toEqual(sn);
    });

    test('should render requirements for dim error', async () => {
      const localLayout = {
        visualization: 'sn',
        foo: { qDimensionInfo: [{}, { qError: { qErrorCode: 7000 } }], qMeasureInfo: [{}] },
      };
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 1,
                    max: () => 2,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 1,
                    max: () => 1,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      const model = {
        getProperties: async () => {},
      };
      await render({ types, model });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(1);
      expect(ftypes[0].props.title).toBe('Visualization.Incomplete');
    });

    test('should render requirements for multiple cubes', async () => {
      const localLayout = { visualization: 'sn', foo: { qDimensionInfo: [], qMeasureInfo: [] } };
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 0,
                    max: () => 0,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 0,
                    max: () => 0,
                    description: () => 'Size',
                  },
                },
                {
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 1,
                    max: () => 1,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 1,
                    max: () => 1,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      const model = {
        getProperties: async () => {},
      };
      await render({ types, model });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(1);
      expect(ftypes[0].props.title).toBe('Visualization.Incomplete');
    });

    test('should render hypercube error', async () => {
      const localLayout = { visualization: 'sn', foo: { qError: { qErrorCode: 1337 } } };
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  layoutPath: '/foo',
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 0,
                    max: () => 0,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 0,
                    max: () => 0,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(1);
      expect(ftypes[0].props.data[0].title).toBe('Visualization.LayoutError');
    });

    test('should render hypercube unfulfilled calculation condition error', async () => {
      const localLayout = { visualization: 'sn', foo: { qError: { qErrorCode: 7005 } } };
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  layoutPath: '/foo',
                  resolveLayout: () => localLayout.foo,
                  dimensions: {
                    min: () => 0,
                    max: () => 0,
                    description: (_properties, ix) =>
                      ix === 0
                        ? 'Column'
                        : 'Cells - dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd dkslfjd ',
                  },
                  measures: {
                    min: () => 0,
                    max: () => 0,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(1);
      expect(ftypes[0].props.data[0].title).toBe('Visualization.UnfulfilledCalculationCondition');
    });

    test('should render top level layout error', async () => {
      layout.qError = { qErrorCode: 7000 };
      const getProperties = jest.fn();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  layoutPath: '/foo',
                  resolveLayout: () => ({ qDimensionInfo: [], qMeasureInfo: [] }),
                  dimensions: {
                    min: () => 1,
                    max: () => 1,
                    description: () => 'Column',
                  },
                  measures: {
                    min: () => 1,
                    max: () => 1,
                    description: () => 'Size',
                  },
                },
              ],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ types, model: { getProperties } });

      const ftypes = renderer.root.findAllByType(CError);
      expect(ftypes).toHaveLength(1);
      expect(ftypes[0].props.title).toBe('Visualization.LayoutError');
      expect(ftypes[0].props.message).toBe('Object.Invalid.Info');
      expect(ftypes[0].props.data).toEqual([]);
      expect(getProperties).not.toHaveBeenCalled();
    });

    test('should go modal (selections)', async () => {
      layout.qSelectionInfo = { qInSelections: true };
      const model = {
        id: 'sn-modal',
      };
      const goModal = jest.fn();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  propertyPath: '/qFoo',
                  layoutPath: '/foo',
                  resolveLayout: () => ({}),
                  dimensions: {
                    min: () => 0,
                    max: () => 0,
                  },
                  measures: {
                    min: () => 0,
                    max: () => 0,
                  },
                },
              ],
            },
          },
        },
        component: {
          selections: {
            id: 'sn-modal',
            setLayout: jest.fn(),
            isModal: jest.fn().mockReturnValue(false),
            goModal,
            canClear: () => false,
            canCancel: () => false,
            canConfirm: () => true,
          },
        },
        selectionToolbar: {
          items: [],
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ model, types });
      expect(goModal).toHaveBeenCalledTimes(1);
      expect(goModal).toHaveBeenCalledWith('/qFoo');
    });

    test('should no modal (selections)', async () => {
      layout.qSelectionInfo = { qInSelections: false };
      const model = { id: 'sn-no-modal' };
      const noModal = jest.fn();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [
                {
                  layoutPath: '/foo',
                  resolveLayout: () => ({}),
                  dimensions: {
                    min: () => 0,
                    max: () => 0,
                  },
                  measures: {
                    min: () => 0,
                    max: () => 0,
                  },
                },
              ],
            },
          },
        },
        component: {
          selections: {
            id: 'sn-no-modal',
            setLayout: jest.fn(),
            isModal: jest.fn().mockReturnValue(true),
            noModal,
            canClear: () => false,
            canCancel: () => false,
            canConfirm: () => true,
          },
        },
        selectionToolbar: {
          items: [],
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ model, types });
      expect(noModal).toHaveBeenCalledTimes(1);
    });
  });

  describe('cell ref', () => {
    test('should expose api', async () => {
      const cellRef = React.createRef();
      const model = {};
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({ model, types, cellRef });

      expect(cellRef.current.setSnOptions instanceof Function).toBe(true);
      expect(cellRef.current.setSnPlugins instanceof Function).toBe(true);
      expect(cellRef.current.exportImage instanceof Function).toBe(true);
      expect(cellRef.current.takeSnapshot instanceof Function).toBe(true);
      expect(cellRef.current.getQae instanceof Function).toBe(true);
    });

    test('should take snapshot', async () => {
      const cellRef = React.createRef();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
          definition: {},
        },
        component: {},
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({
        types,
        cellRef,
        rendererOptions: {
          createNodeMock: (/* e */) => ({
            getBoundingClientRect: () => ({ left: 100, top: 200, width: 300, height: 400 }),
          }),
        },
      });
      /*
      await act(async () => {
        global.window.addEventListener.callArg(1);
      });
      */
      const snapshot = await cellRef.current.takeSnapshot();
      const { key } = snapshot;
      delete snapshot.key;
      expect(typeof key).toBe('string');
      expect(snapshot).toEqual({
        layout,
        meta: {
          appLayout: { foo: 'app-layout' },
          language: 'sv',
          theme: 'dark',
          size: {
            height: 400,
            width: 300,
          },
        },
      });
    });

    test('should take snapshot in client format when snapshotFormat option is set', async () => {
      const cellRef = React.createRef();
      const sn = { generator: { qae: { data: { targets: [] } }, definition: {} }, component: {} };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({
        types,
        cellRef,
        initialSnOptions: { snapshotFormat: 'client' },
        rendererOptions: {
          createNodeMock: (/* e */) => ({
            getBoundingClientRect: () => ({ left: 100, top: 200, width: 300, height: 400 }),
          }),
        },
      });
      const snapshot = await cellRef.current.takeSnapshot();
      expect(snapshot.meta).toBeUndefined();
      expect(snapshot.snapshotData.object.size).toEqual({ w: 300, h: 400 });
    });

    test('should take snapshot and call setSnapshotData', async () => {
      const cellRef = React.createRef();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
          definition: {},
        },
        component: {
          setSnapshotData: () => ({
            foo: 'bar',
          }),
        },
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({
        types,
        cellRef,
        rendererOptions: {
          createNodeMock: (/* e */) => ({
            getBoundingClientRect: () => ({ left: 100, top: 200, width: 300, height: 400 }),
          }),
        },
      });
      /*
      await act(async () => {
        global.window.addEventListener.callArg(1);
      });
      */
      const snapshot = await cellRef.current.takeSnapshot();
      expect(snapshot.layout).toEqual({ foo: 'bar' });
    });

    test('should not export image', async () => {
      const config = {
        snapshot: {
          capture: false,
        },
      };
      const cellRef = React.createRef();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
        component: {},
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({
        types,
        cellRef,
        config,
      });
      try {
        await cellRef.current.exportImage();
      } catch (error) {
        expect(error.message).toBe('Stardust embed has not been configured with snapshot.capture callback');
      }
    });

    test('should export image', async () => {
      const config = {
        snapshot: {
          capture: jest.fn().mockReturnValue('snapped'),
        },
      };
      const cellRef = React.createRef();
      const sn = {
        generator: {
          qae: {
            data: {
              targets: [],
            },
          },
        },
        component: {},
      };
      const types = {
        get: jest.fn().mockReturnValue({
          supernova: async () => ({ create: () => sn }),
        }),
        getSupportedVersion: jest.fn().mockReturnValue('1.0.0'),
      };
      await render({
        types,
        cellRef,
        config,
      });
      jest.spyOn(cellRef.current, 'takeSnapshot').mockReturnValue('snapshot');
      const res = await cellRef.current.exportImage();
      expect(config.snapshot.capture).toHaveBeenCalledWith('snapshot');
      expect(res).toBe('snapped');
    });
  });
});
