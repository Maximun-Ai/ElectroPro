var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateAdd = (obj, member, value) => member.has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);

// node_modules/@capacitor/core/dist/index.js
var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
var init_dist = __esm({
  "node_modules/@capacitor/core/dist/index.js"() {
    (function(ExceptionCode2) {
      ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
      ExceptionCode2["Unavailable"] = "UNAVAILABLE";
    })(ExceptionCode || (ExceptionCode = {}));
    CapacitorException = class extends Error {
      constructor(message, code, data) {
        super(message);
        this.message = message;
        this.code = code;
        this.data = data;
      }
    };
    getPlatformId = (win) => {
      var _a, _b;
      if (win === null || win === void 0 ? void 0 : win.androidBridge) {
        return "android";
      } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
        return "ios";
      } else {
        return "web";
      }
    };
    createCapacitor = (win) => {
      const capCustomPlatform = win.CapacitorCustomPlatform || null;
      const cap = win.Capacitor || {};
      const Plugins = cap.Plugins = cap.Plugins || {};
      const getPlatform = () => {
        return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
      };
      const isNativePlatform = () => getPlatform() !== "web";
      const isPluginAvailable = (pluginName) => {
        const plugin = registeredPlugins.get(pluginName);
        if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
          return true;
        }
        if (getPluginHeader(pluginName)) {
          return true;
        }
        return false;
      };
      const getPluginHeader = (pluginName) => {
        var _a;
        return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
      };
      const handleError = (err) => win.console.error(err);
      const registeredPlugins = /* @__PURE__ */ new Map();
      const registerPlugin2 = (pluginName, jsImplementations = {}) => {
        const registeredPlugin = registeredPlugins.get(pluginName);
        if (registeredPlugin) {
          console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
          return registeredPlugin.proxy;
        }
        const platform = getPlatform();
        const pluginHeader = getPluginHeader(pluginName);
        let jsImplementation;
        const loadPluginImplementation = async () => {
          if (!jsImplementation && platform in jsImplementations) {
            jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
          } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
            jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
          }
          return jsImplementation;
        };
        const createPluginMethod = (impl, prop) => {
          var _a, _b;
          if (pluginHeader) {
            const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
            if (methodHeader) {
              if (methodHeader.rtype === "promise") {
                return (options) => cap.nativePromise(pluginName, prop.toString(), options);
              } else {
                return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
              }
            } else if (impl) {
              return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
            }
          } else if (impl) {
            return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
          } else {
            throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
          }
        };
        const createPluginMethodWrapper = (prop) => {
          let remove;
          const wrapper = (...args) => {
            const p = loadPluginImplementation().then((impl) => {
              const fn = createPluginMethod(impl, prop);
              if (fn) {
                const p2 = fn(...args);
                remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                return p2;
              } else {
                throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
              }
            });
            if (prop === "addListener") {
              p.remove = async () => remove();
            }
            return p;
          };
          wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
          Object.defineProperty(wrapper, "name", {
            value: prop,
            writable: false,
            configurable: false
          });
          return wrapper;
        };
        const addListener = createPluginMethodWrapper("addListener");
        const removeListener = createPluginMethodWrapper("removeListener");
        const addListenerNative = (eventName, callback) => {
          const call = addListener({ eventName }, callback).then((callbackId) => callbackId);
          const remove = async () => {
            const callbackId = await call;
            await removeListener({
              eventName,
              callbackId
            });
          };
          const p = new Promise((resolve2) => call.then(() => resolve2({ remove })));
          p.remove = async () => {
            console.warn(`Using addListener() without 'await' is deprecated.`);
            await remove();
          };
          return p;
        };
        const proxy = new Proxy({}, {
          get(_, prop) {
            switch (prop) {
              // https://github.com/facebook/react/issues/20030
              case "$$typeof":
                return void 0;
              case "toJSON":
                return () => ({});
              case "addListener":
                return pluginHeader ? addListenerNative : addListener;
              case "removeListener":
                return removeListener;
              default:
                return createPluginMethodWrapper(prop);
            }
          }
        });
        Plugins[pluginName] = proxy;
        registeredPlugins.set(pluginName, {
          name: pluginName,
          proxy,
          platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
        });
        return proxy;
      };
      if (!cap.convertFileSrc) {
        cap.convertFileSrc = (filePath) => filePath;
      }
      cap.getPlatform = getPlatform;
      cap.handleError = handleError;
      cap.isNativePlatform = isNativePlatform;
      cap.isPluginAvailable = isPluginAvailable;
      cap.registerPlugin = registerPlugin2;
      cap.Exception = CapacitorException;
      cap.DEBUG = !!cap.DEBUG;
      cap.isLoggingEnabled = !!cap.isLoggingEnabled;
      return cap;
    };
    initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
    Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    registerPlugin = Capacitor.registerPlugin;
    WebPlugin = class {
      constructor() {
        this.listeners = {};
        this.retainedEventArguments = {};
        this.windowListeners = {};
      }
      addListener(eventName, listenerFunc) {
        let firstListener = false;
        const listeners = this.listeners[eventName];
        if (!listeners) {
          this.listeners[eventName] = [];
          firstListener = true;
        }
        this.listeners[eventName].push(listenerFunc);
        const windowListener = this.windowListeners[eventName];
        if (windowListener && !windowListener.registered) {
          this.addWindowListener(windowListener);
        }
        if (firstListener) {
          this.sendRetainedArgumentsForEvent(eventName);
        }
        const remove = async () => this.removeListener(eventName, listenerFunc);
        const p = Promise.resolve({ remove });
        return p;
      }
      async removeAllListeners() {
        this.listeners = {};
        for (const listener in this.windowListeners) {
          this.removeWindowListener(this.windowListeners[listener]);
        }
        this.windowListeners = {};
      }
      notifyListeners(eventName, data, retainUntilConsumed) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          if (retainUntilConsumed) {
            let args = this.retainedEventArguments[eventName];
            if (!args) {
              args = [];
            }
            args.push(data);
            this.retainedEventArguments[eventName] = args;
          }
          return;
        }
        listeners.forEach((listener) => listener(data));
      }
      hasListeners(eventName) {
        var _a;
        return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
      }
      registerWindowListener(windowEventName, pluginEventName) {
        this.windowListeners[pluginEventName] = {
          registered: false,
          windowEventName,
          pluginEventName,
          handler: (event) => {
            this.notifyListeners(pluginEventName, event);
          }
        };
      }
      unimplemented(msg = "not implemented") {
        return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
      }
      unavailable(msg = "not available") {
        return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
      }
      async removeListener(eventName, listenerFunc) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          return;
        }
        const index = listeners.indexOf(listenerFunc);
        if (index !== -1) {
          this.listeners[eventName].splice(index, 1);
        }
        if (!this.listeners[eventName].length) {
          this.removeWindowListener(this.windowListeners[eventName]);
        }
      }
      addWindowListener(handle) {
        window.addEventListener(handle.windowEventName, handle.handler);
        handle.registered = true;
      }
      removeWindowListener(handle) {
        if (!handle) {
          return;
        }
        window.removeEventListener(handle.windowEventName, handle.handler);
        handle.registered = false;
      }
      sendRetainedArgumentsForEvent(eventName) {
        const args = this.retainedEventArguments[eventName];
        if (!args) {
          return;
        }
        delete this.retainedEventArguments[eventName];
        args.forEach((arg) => {
          this.notifyListeners(eventName, arg);
        });
      }
    };
    encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode(key).trim();
          value = decode(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode(options.key);
          const encodedValue = encode(options.value);
          const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
          const path = (options.path || "/").replace("path=", "");
          const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
          document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async deleteCookie(options) {
        try {
          document.cookie = `${options.key}=; Max-Age=0`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearCookies() {
        try {
          const cookies = document.cookie.split(";") || [];
          for (const cookie of cookies) {
            document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
          }
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearAllCookies() {
        try {
          await this.clearCookies();
        } catch (error) {
          return Promise.reject(error);
        }
      }
    };
    CapacitorCookies = registerPlugin("CapacitorCookies", {
      web: () => new CapacitorCookiesPluginWeb()
    });
    readBlobAsBase64 = async (blob) => new Promise((resolve2, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result;
        resolve2(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(blob);
    });
    normalizeHttpHeaders = (headers = {}) => {
      const originalKeys = Object.keys(headers);
      const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
      const normalized = loweredKeys.reduce((acc, key, index) => {
        acc[key] = headers[originalKeys[index]];
        return acc;
      }, {});
      return normalized;
    };
    buildUrlParams = (params, shouldEncode = true) => {
      if (!params)
        return null;
      const output = Object.entries(params).reduce((accumulator, entry) => {
        const [key, value] = entry;
        let encodedValue;
        let item;
        if (Array.isArray(value)) {
          item = "";
          value.forEach((str) => {
            encodedValue = shouldEncode ? encodeURIComponent(str) : str;
            item += `${key}=${encodedValue}&`;
          });
          item.slice(0, -1);
        } else {
          encodedValue = shouldEncode ? encodeURIComponent(value) : value;
          item = `${key}=${encodedValue}`;
        }
        return `${accumulator}&${item}`;
      }, "");
      return output.substr(1);
    };
    buildRequestInit = (options, extra = {}) => {
      const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
      const headers = normalizeHttpHeaders(options.headers);
      const type = headers["content-type"] || "";
      if (typeof options.data === "string") {
        output.body = options.data;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(options.data || {})) {
          params.set(key, value);
        }
        output.body = params.toString();
      } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
        const form = new FormData();
        if (options.data instanceof FormData) {
          options.data.forEach((value, key) => {
            form.append(key, value);
          });
        } else {
          for (const key of Object.keys(options.data)) {
            form.append(key, options.data[key]);
          }
        }
        output.body = form;
        const headers2 = new Headers(output.headers);
        headers2.delete("content-type");
        output.headers = headers2;
      } else if (type.includes("application/json") || typeof options.data === "object") {
        output.body = JSON.stringify(options.data);
      }
      return output;
    };
    CapacitorHttpPluginWeb = class extends WebPlugin {
      /**
       * Perform an Http request given a set of options
       * @param options Options to build the HTTP request
       */
      async request(options) {
        const requestInit = buildRequestInit(options, options.webFetchExtra);
        const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
        const url = urlParams ? `${options.url}?${urlParams}` : options.url;
        const response = await fetch(url, requestInit);
        const contentType = response.headers.get("content-type") || "";
        let { responseType = "text" } = response.ok ? options : {};
        if (contentType.includes("application/json")) {
          responseType = "json";
        }
        let data;
        let blob;
        switch (responseType) {
          case "arraybuffer":
          case "blob":
            blob = await response.blob();
            data = await readBlobAsBase64(blob);
            break;
          case "json":
            data = await response.json();
            break;
          case "document":
          case "text":
          default:
            data = await response.text();
        }
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          data,
          headers,
          status: response.status,
          url: response.url
        };
      }
      /**
       * Perform an Http GET request given a set of options
       * @param options Options to build the HTTP request
       */
      async get(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
      }
      /**
       * Perform an Http POST request given a set of options
       * @param options Options to build the HTTP request
       */
      async post(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
      }
      /**
       * Perform an Http PUT request given a set of options
       * @param options Options to build the HTTP request
       */
      async put(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
      }
      /**
       * Perform an Http PATCH request given a set of options
       * @param options Options to build the HTTP request
       */
      async patch(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
      }
      /**
       * Perform an Http DELETE request given a set of options
       * @param options Options to build the HTTP request
       */
      async delete(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
      }
    };
    CapacitorHttp = registerPlugin("CapacitorHttp", {
      web: () => new CapacitorHttpPluginWeb()
    });
    (function(SystemBarsStyle2) {
      SystemBarsStyle2["Dark"] = "DARK";
      SystemBarsStyle2["Light"] = "LIGHT";
      SystemBarsStyle2["Default"] = "DEFAULT";
    })(SystemBarsStyle || (SystemBarsStyle = {}));
    (function(SystemBarType2) {
      SystemBarType2["StatusBar"] = "StatusBar";
      SystemBarType2["NavigationBar"] = "NavigationBar";
    })(SystemBarType || (SystemBarType = {}));
    SystemBarsPluginWeb = class extends WebPlugin {
      async setStyle() {
        this.unavailable("not available for web");
      }
      async setAnimation() {
        this.unavailable("not available for web");
      }
      async show() {
        this.unavailable("not available for web");
      }
      async hide() {
        this.unavailable("not available for web");
      }
    };
    SystemBars = registerPlugin("SystemBars", {
      web: () => new SystemBarsPluginWeb()
    });
  }
});

// node_modules/@capacitor/app/dist/esm/web.js
var web_exports = {};
__export(web_exports, {
  AppWeb: () => AppWeb
});
var AppWeb;
var init_web = __esm({
  "node_modules/@capacitor/app/dist/esm/web.js"() {
    init_dist();
    AppWeb = class extends WebPlugin {
      constructor() {
        super();
        this.handleVisibilityChange = () => {
          const data = {
            isActive: document.hidden !== true
          };
          this.notifyListeners("appStateChange", data);
          if (document.hidden) {
            this.notifyListeners("pause", null);
          } else {
            this.notifyListeners("resume", null);
          }
        };
        document.addEventListener("visibilitychange", this.handleVisibilityChange, false);
      }
      exitApp() {
        throw this.unimplemented("Not implemented on web.");
      }
      async getInfo() {
        throw this.unimplemented("Not implemented on web.");
      }
      async getLaunchUrl() {
        return { url: "" };
      }
      async getState() {
        return { isActive: document.hidden !== true };
      }
      async minimizeApp() {
        throw this.unimplemented("Not implemented on web.");
      }
      async toggleBackButtonHandler() {
        throw this.unimplemented("Not implemented on web.");
      }
      async getAppLanguage() {
        return {
          value: navigator.language.split("-")[0].toLowerCase()
        };
      }
    };
  }
});

// node_modules/@capacitor/filesystem/dist/esm/definitions.js
var Directory, Encoding;
var init_definitions = __esm({
  "node_modules/@capacitor/filesystem/dist/esm/definitions.js"() {
    (function(Directory2) {
      Directory2["Documents"] = "DOCUMENTS";
      Directory2["Data"] = "DATA";
      Directory2["Library"] = "LIBRARY";
      Directory2["Cache"] = "CACHE";
      Directory2["External"] = "EXTERNAL";
      Directory2["ExternalStorage"] = "EXTERNAL_STORAGE";
      Directory2["ExternalCache"] = "EXTERNAL_CACHE";
      Directory2["LibraryNoCloud"] = "LIBRARY_NO_CLOUD";
      Directory2["Temporary"] = "TEMPORARY";
    })(Directory || (Directory = {}));
    (function(Encoding2) {
      Encoding2["UTF8"] = "utf8";
      Encoding2["ASCII"] = "ascii";
      Encoding2["UTF16"] = "utf16";
    })(Encoding || (Encoding = {}));
  }
});

// node_modules/@capacitor/filesystem/dist/esm/web.js
var web_exports2 = {};
__export(web_exports2, {
  FilesystemWeb: () => FilesystemWeb
});
function resolve(path) {
  const posix = path.split("/").filter((item) => item !== ".");
  const newPosix = [];
  posix.forEach((item) => {
    if (item === ".." && newPosix.length > 0 && newPosix[newPosix.length - 1] !== "..") {
      newPosix.pop();
    } else {
      newPosix.push(item);
    }
  });
  return newPosix.join("/");
}
function isPathParent(parent, children) {
  parent = resolve(parent);
  children = resolve(children);
  const pathsA = parent.split("/");
  const pathsB = children.split("/");
  return parent !== children && pathsA.every((value, index) => value === pathsB[index]);
}
var FilesystemWeb;
var init_web2 = __esm({
  "node_modules/@capacitor/filesystem/dist/esm/web.js"() {
    init_dist();
    init_definitions();
    FilesystemWeb = class _FilesystemWeb extends WebPlugin {
      constructor() {
        super(...arguments);
        this.DB_VERSION = 1;
        this.DB_NAME = "Disc";
        this._writeCmds = ["add", "put", "delete"];
        this.downloadFile = async (options) => {
          var _a, _b;
          const requestInit = buildRequestInit(options, options.webFetchExtra);
          const response = await fetch(options.url, requestInit);
          let blob;
          if (!options.progress)
            blob = await response.blob();
          else if (!(response === null || response === void 0 ? void 0 : response.body))
            blob = new Blob();
          else {
            const reader = response.body.getReader();
            let bytes = 0;
            const chunks = [];
            const contentType = response.headers.get("content-type");
            const contentLength = parseInt(response.headers.get("content-length") || "0", 10);
            while (true) {
              const { done, value } = await reader.read();
              if (done)
                break;
              chunks.push(value);
              bytes += (value === null || value === void 0 ? void 0 : value.length) || 0;
              const status = {
                url: options.url,
                bytes,
                contentLength
              };
              this.notifyListeners("progress", status);
            }
            const allChunks = new Uint8Array(bytes);
            let position = 0;
            for (const chunk of chunks) {
              if (typeof chunk === "undefined")
                continue;
              allChunks.set(chunk, position);
              position += chunk.length;
            }
            blob = new Blob([allChunks.buffer], { type: contentType || void 0 });
          }
          const result = await this.writeFile({
            path: options.path,
            directory: (_a = options.directory) !== null && _a !== void 0 ? _a : void 0,
            recursive: (_b = options.recursive) !== null && _b !== void 0 ? _b : false,
            data: blob
          });
          return { path: result.uri, blob };
        };
      }
      readFileInChunks(_options, _callback) {
        throw this.unavailable("Method not implemented.");
      }
      async initDb() {
        if (this._db !== void 0) {
          return this._db;
        }
        if (!("indexedDB" in window)) {
          throw this.unavailable("This browser doesn't support IndexedDB");
        }
        return new Promise((resolve2, reject) => {
          const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);
          request.onupgradeneeded = _FilesystemWeb.doUpgrade;
          request.onsuccess = () => {
            this._db = request.result;
            resolve2(request.result);
          };
          request.onerror = () => reject(request.error);
          request.onblocked = () => {
            console.warn("db blocked");
          };
        });
      }
      static doUpgrade(event) {
        const eventTarget = event.target;
        const db2 = eventTarget.result;
        switch (event.oldVersion) {
          case 0:
          case 1:
          default: {
            if (db2.objectStoreNames.contains("FileStorage")) {
              db2.deleteObjectStore("FileStorage");
            }
            const store = db2.createObjectStore("FileStorage", { keyPath: "path" });
            store.createIndex("by_folder", "folder");
          }
        }
      }
      async dbRequest(cmd, args) {
        const readFlag = this._writeCmds.indexOf(cmd) !== -1 ? "readwrite" : "readonly";
        return this.initDb().then((conn) => {
          return new Promise((resolve2, reject) => {
            const tx = conn.transaction(["FileStorage"], readFlag);
            const store = tx.objectStore("FileStorage");
            const req = store[cmd](...args);
            req.onsuccess = () => resolve2(req.result);
            req.onerror = () => reject(req.error);
          });
        });
      }
      async dbIndexRequest(indexName, cmd, args) {
        const readFlag = this._writeCmds.indexOf(cmd) !== -1 ? "readwrite" : "readonly";
        return this.initDb().then((conn) => {
          return new Promise((resolve2, reject) => {
            const tx = conn.transaction(["FileStorage"], readFlag);
            const store = tx.objectStore("FileStorage");
            const index = store.index(indexName);
            const req = index[cmd](...args);
            req.onsuccess = () => resolve2(req.result);
            req.onerror = () => reject(req.error);
          });
        });
      }
      getPath(directory, uriPath) {
        const cleanedUriPath = uriPath !== void 0 ? uriPath.replace(/^[/]+|[/]+$/g, "") : "";
        let fsPath = "";
        if (directory !== void 0)
          fsPath += "/" + directory;
        if (uriPath !== "")
          fsPath += "/" + cleanedUriPath;
        return fsPath;
      }
      async clear() {
        const conn = await this.initDb();
        const tx = conn.transaction(["FileStorage"], "readwrite");
        const store = tx.objectStore("FileStorage");
        store.clear();
      }
      /**
       * Read a file from disk
       * @param options options for the file read
       * @return a promise that resolves with the read file data result
       */
      async readFile(options) {
        const path = this.getPath(options.directory, options.path);
        const entry = await this.dbRequest("get", [path]);
        if (entry === void 0)
          throw Error("File does not exist.");
        return { data: entry.content ? entry.content : "" };
      }
      /**
       * Write a file to disk in the specified location on device
       * @param options options for the file write
       * @return a promise that resolves with the file write result
       */
      async writeFile(options) {
        const path = this.getPath(options.directory, options.path);
        let data = options.data;
        const encoding = options.encoding;
        const doRecursive = options.recursive;
        const occupiedEntry = await this.dbRequest("get", [path]);
        if (occupiedEntry && occupiedEntry.type === "directory")
          throw Error("The supplied path is a directory.");
        const parentPath = path.substr(0, path.lastIndexOf("/"));
        const parentEntry = await this.dbRequest("get", [parentPath]);
        if (parentEntry === void 0) {
          const subDirIndex = parentPath.indexOf("/", 1);
          if (subDirIndex !== -1) {
            const parentArgPath = parentPath.substr(subDirIndex);
            await this.mkdir({
              path: parentArgPath,
              directory: options.directory,
              recursive: doRecursive
            });
          }
        }
        if (!encoding && !(data instanceof Blob)) {
          data = data.indexOf(",") >= 0 ? data.split(",")[1] : data;
          if (!this.isBase64String(data))
            throw Error("The supplied data is not valid base64 content.");
        }
        const now = Date.now();
        const pathObj = {
          path,
          folder: parentPath,
          type: "file",
          size: data instanceof Blob ? data.size : data.length,
          ctime: now,
          mtime: now,
          content: data
        };
        await this.dbRequest("put", [pathObj]);
        return {
          uri: pathObj.path
        };
      }
      /**
       * Append to a file on disk in the specified location on device
       * @param options options for the file append
       * @return a promise that resolves with the file write result
       */
      async appendFile(options) {
        const path = this.getPath(options.directory, options.path);
        let data = options.data;
        const encoding = options.encoding;
        const parentPath = path.substr(0, path.lastIndexOf("/"));
        const now = Date.now();
        let ctime = now;
        const occupiedEntry = await this.dbRequest("get", [path]);
        if (occupiedEntry && occupiedEntry.type === "directory")
          throw Error("The supplied path is a directory.");
        const parentEntry = await this.dbRequest("get", [parentPath]);
        if (parentEntry === void 0) {
          const subDirIndex = parentPath.indexOf("/", 1);
          if (subDirIndex !== -1) {
            const parentArgPath = parentPath.substr(subDirIndex);
            await this.mkdir({
              path: parentArgPath,
              directory: options.directory,
              recursive: true
            });
          }
        }
        if (!encoding && !this.isBase64String(data))
          throw Error("The supplied data is not valid base64 content.");
        if (occupiedEntry !== void 0) {
          if (occupiedEntry.content instanceof Blob) {
            throw Error("The occupied entry contains a Blob object which cannot be appended to.");
          }
          if (occupiedEntry.content !== void 0 && !encoding) {
            data = btoa(atob(occupiedEntry.content) + atob(data));
          } else {
            data = occupiedEntry.content + data;
          }
          ctime = occupiedEntry.ctime;
        }
        const pathObj = {
          path,
          folder: parentPath,
          type: "file",
          size: data.length,
          ctime,
          mtime: now,
          content: data
        };
        await this.dbRequest("put", [pathObj]);
      }
      /**
       * Delete a file from disk
       * @param options options for the file delete
       * @return a promise that resolves with the deleted file data result
       */
      async deleteFile(options) {
        const path = this.getPath(options.directory, options.path);
        const entry = await this.dbRequest("get", [path]);
        if (entry === void 0)
          throw Error("File does not exist.");
        const entries = await this.dbIndexRequest("by_folder", "getAllKeys", [IDBKeyRange.only(path)]);
        if (entries.length !== 0)
          throw Error("Folder is not empty.");
        await this.dbRequest("delete", [path]);
      }
      /**
       * Create a directory.
       * @param options options for the mkdir
       * @return a promise that resolves with the mkdir result
       */
      async mkdir(options) {
        const path = this.getPath(options.directory, options.path);
        const doRecursive = options.recursive;
        const parentPath = path.substr(0, path.lastIndexOf("/"));
        const depth = (path.match(/\//g) || []).length;
        const parentEntry = await this.dbRequest("get", [parentPath]);
        const occupiedEntry = await this.dbRequest("get", [path]);
        if (depth === 1)
          throw Error("Cannot create Root directory");
        if (occupiedEntry !== void 0)
          throw Error("Current directory does already exist.");
        if (!doRecursive && depth !== 2 && parentEntry === void 0)
          throw Error("Parent directory must exist");
        if (doRecursive && depth !== 2 && parentEntry === void 0) {
          const parentArgPath = parentPath.substr(parentPath.indexOf("/", 1));
          await this.mkdir({
            path: parentArgPath,
            directory: options.directory,
            recursive: doRecursive
          });
        }
        const now = Date.now();
        const pathObj = {
          path,
          folder: parentPath,
          type: "directory",
          size: 0,
          ctime: now,
          mtime: now
        };
        await this.dbRequest("put", [pathObj]);
      }
      /**
       * Remove a directory
       * @param options the options for the directory remove
       */
      async rmdir(options) {
        const { path, directory, recursive } = options;
        const fullPath = this.getPath(directory, path);
        const entry = await this.dbRequest("get", [fullPath]);
        if (entry === void 0)
          throw Error("Folder does not exist.");
        if (entry.type !== "directory")
          throw Error("Requested path is not a directory");
        const readDirResult = await this.readdir({ path, directory });
        if (readDirResult.files.length !== 0 && !recursive)
          throw Error("Folder is not empty");
        for (const entry2 of readDirResult.files) {
          const entryPath = `${path}/${entry2.name}`;
          const entryObj = await this.stat({ path: entryPath, directory });
          if (entryObj.type === "file") {
            await this.deleteFile({ path: entryPath, directory });
          } else {
            await this.rmdir({ path: entryPath, directory, recursive });
          }
        }
        await this.dbRequest("delete", [fullPath]);
      }
      /**
       * Return a list of files from the directory (not recursive)
       * @param options the options for the readdir operation
       * @return a promise that resolves with the readdir directory listing result
       */
      async readdir(options) {
        const path = this.getPath(options.directory, options.path);
        const entry = await this.dbRequest("get", [path]);
        if (options.path !== "" && entry === void 0)
          throw Error("Folder does not exist.");
        const entries = await this.dbIndexRequest("by_folder", "getAllKeys", [IDBKeyRange.only(path)]);
        const files = await Promise.all(entries.map(async (e) => {
          let subEntry = await this.dbRequest("get", [e]);
          if (subEntry === void 0) {
            subEntry = await this.dbRequest("get", [e + "/"]);
          }
          return {
            name: e.substring(path.length + 1),
            type: subEntry.type,
            size: subEntry.size,
            ctime: subEntry.ctime,
            mtime: subEntry.mtime,
            uri: subEntry.path
          };
        }));
        return { files };
      }
      /**
       * Return full File URI for a path and directory
       * @param options the options for the stat operation
       * @return a promise that resolves with the file stat result
       */
      async getUri(options) {
        const path = this.getPath(options.directory, options.path);
        let entry = await this.dbRequest("get", [path]);
        if (entry === void 0) {
          entry = await this.dbRequest("get", [path + "/"]);
        }
        return {
          uri: (entry === null || entry === void 0 ? void 0 : entry.path) || path
        };
      }
      /**
       * Return data about a file
       * @param options the options for the stat operation
       * @return a promise that resolves with the file stat result
       */
      async stat(options) {
        const path = this.getPath(options.directory, options.path);
        let entry = await this.dbRequest("get", [path]);
        if (entry === void 0) {
          entry = await this.dbRequest("get", [path + "/"]);
        }
        if (entry === void 0)
          throw Error("Entry does not exist.");
        return {
          name: entry.path.substring(path.length + 1),
          type: entry.type,
          size: entry.size,
          ctime: entry.ctime,
          mtime: entry.mtime,
          uri: entry.path
        };
      }
      /**
       * Rename a file or directory
       * @param options the options for the rename operation
       * @return a promise that resolves with the rename result
       */
      async rename(options) {
        await this._copy(options, true);
        return;
      }
      /**
       * Copy a file or directory
       * @param options the options for the copy operation
       * @return a promise that resolves with the copy result
       */
      async copy(options) {
        return this._copy(options, false);
      }
      async requestPermissions() {
        return { publicStorage: "granted" };
      }
      async checkPermissions() {
        return { publicStorage: "granted" };
      }
      /**
       * Function that can perform a copy or a rename
       * @param options the options for the rename operation
       * @param doRename whether to perform a rename or copy operation
       * @return a promise that resolves with the result
       */
      async _copy(options, doRename = false) {
        let { toDirectory } = options;
        const { to, from, directory: fromDirectory } = options;
        if (!to || !from) {
          throw Error("Both to and from must be provided");
        }
        if (!toDirectory) {
          toDirectory = fromDirectory;
        }
        const fromPath = this.getPath(fromDirectory, from);
        const toPath = this.getPath(toDirectory, to);
        if (fromPath === toPath) {
          return {
            uri: toPath
          };
        }
        if (isPathParent(fromPath, toPath)) {
          throw Error("To path cannot contain the from path");
        }
        let toObj;
        try {
          toObj = await this.stat({
            path: to,
            directory: toDirectory
          });
        } catch (e) {
          const toPathComponents = to.split("/");
          toPathComponents.pop();
          const toPath2 = toPathComponents.join("/");
          if (toPathComponents.length > 0) {
            const toParentDirectory = await this.stat({
              path: toPath2,
              directory: toDirectory
            });
            if (toParentDirectory.type !== "directory") {
              throw new Error("Parent directory of the to path is a file");
            }
          }
        }
        if (toObj && toObj.type === "directory") {
          throw new Error("Cannot overwrite a directory with a file");
        }
        const fromObj = await this.stat({
          path: from,
          directory: fromDirectory
        });
        const updateTime = async (path, ctime2, mtime) => {
          const fullPath = this.getPath(toDirectory, path);
          const entry = await this.dbRequest("get", [fullPath]);
          entry.ctime = ctime2;
          entry.mtime = mtime;
          await this.dbRequest("put", [entry]);
        };
        const ctime = fromObj.ctime ? fromObj.ctime : Date.now();
        switch (fromObj.type) {
          // The "from" object is a file
          case "file": {
            const file = await this.readFile({
              path: from,
              directory: fromDirectory
            });
            if (doRename) {
              await this.deleteFile({
                path: from,
                directory: fromDirectory
              });
            }
            let encoding;
            if (!(file.data instanceof Blob) && !this.isBase64String(file.data)) {
              encoding = Encoding.UTF8;
            }
            const writeResult = await this.writeFile({
              path: to,
              directory: toDirectory,
              data: file.data,
              encoding
            });
            if (doRename) {
              await updateTime(to, ctime, fromObj.mtime);
            }
            return writeResult;
          }
          case "directory": {
            if (toObj) {
              throw Error("Cannot move a directory over an existing object");
            }
            try {
              await this.mkdir({
                path: to,
                directory: toDirectory,
                recursive: false
              });
              if (doRename) {
                await updateTime(to, ctime, fromObj.mtime);
              }
            } catch (e) {
            }
            const contents = (await this.readdir({
              path: from,
              directory: fromDirectory
            })).files;
            for (const filename of contents) {
              await this._copy({
                from: `${from}/${filename.name}`,
                to: `${to}/${filename.name}`,
                directory: fromDirectory,
                toDirectory
              }, doRename);
            }
            if (doRename) {
              await this.rmdir({
                path: from,
                directory: fromDirectory
              });
            }
          }
        }
        return {
          uri: toPath
        };
      }
      isBase64String(str) {
        try {
          return btoa(atob(str)) == str;
        } catch (err) {
          return false;
        }
      }
    };
    FilesystemWeb._debug = true;
  }
});

// node_modules/@capacitor/share/dist/esm/web.js
var web_exports3 = {};
__export(web_exports3, {
  ShareWeb: () => ShareWeb
});
var ShareWeb;
var init_web3 = __esm({
  "node_modules/@capacitor/share/dist/esm/web.js"() {
    init_dist();
    ShareWeb = class extends WebPlugin {
      async canShare() {
        if (typeof navigator === "undefined" || !navigator.share) {
          return { value: false };
        } else {
          return { value: true };
        }
      }
      async share(options) {
        if (typeof navigator === "undefined" || !navigator.share) {
          throw this.unavailable("Share API not available in this browser");
        }
        await navigator.share({
          title: options.title,
          text: options.text,
          url: options.url
        });
        return {};
      }
    };
  }
});

// app-src/src/core/normative/profile.js
var RULE_FIELDS = ["id", "key", "value", "unit", "standard_id", "edition", "clause_or_table", "verified_at", "validation_state", "license_note"];
var RULE_KEYS = /* @__PURE__ */ new Set(["ampacity", "kt", "kg", "dv_limit"]);
var isRecord = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
var isText = (x, max = 500) => typeof x === "string" && x.trim().length > 0 && x.length <= max;
var isDate = (x) => typeof x === "string" && x.length <= 40 && Number.isFinite(Date.parse(x));
function validateProfile(p) {
  const errors = [];
  if (!isRecord(p)) return { ok: false, errors: ["Perfil inv\xE1lido"], verified: false };
  for (const [f2, max] of Object.entries({ id: 120, name: 200, jurisdiction: 80, version: 80, status: 20 }))
    if (!isText(p[f2], max)) errors.push(`Falta o es inv\xE1lido ${f2}`);
  if (p.status && !["draft", "verified"].includes(p.status)) errors.push("status debe ser draft o verified");
  if (p.rules !== void 0 && !Array.isArray(p.rules)) errors.push("rules debe ser una lista");
  const rules = Array.isArray(p.rules) ? p.rules : [];
  if (rules.length > 5e3) errors.push("rules excede el l\xEDmite de 5000 reglas");
  const ids = /* @__PURE__ */ new Set();
  for (const [i, r] of rules.entries()) {
    if (!isRecord(r)) {
      errors.push(`rules[${i}] debe ser un objeto`);
      continue;
    }
    for (const f2 of RULE_FIELDS) {
      if (f2 === "value") continue;
      if (!isText(r[f2], f2 === "license_note" ? 500 : 300)) errors.push(`rules[${i}] falta o es inv\xE1lido ${f2}`);
    }
    if (!RULE_KEYS.has(r.key)) errors.push(`rules[${i}] key no admitida`);
    if (!Number.isFinite(r.value) || r.value <= 0) errors.push(`rules[${i}] value debe ser finito y mayor que cero`);
    if (r.key === "kt" || r.key === "kg") {
      if (!(r.value > 0 && r.value <= 1)) errors.push(`rules[${i}] factor ${r.key} debe estar en (0,1]`);
    }
    if (r.key === "dv_limit") {
      if (!(r.value > 0 && r.value <= 100)) errors.push(`rules[${i}] l\xEDmite de ca\xEDda debe estar en (0,100] %`);
    }
    if (!["pending", "verified"].includes(r.validation_state)) errors.push(`rules[${i}] validation_state inv\xE1lido`);
    if (r.verified_at && !isDate(r.verified_at)) errors.push(`rules[${i}] verified_at inv\xE1lido`);
    if (r.id) {
      if (ids.has(r.id)) errors.push(`rules[${i}] id duplicado`);
      ids.add(r.id);
    }
    if (r.key === "ampacity") {
      if (!Number.isFinite(r.section_mm2) || r.section_mm2 <= 0) errors.push(`rules[${i}] section_mm2 debe ser mayor que cero`);
      if (!isText(r.method, 120)) errors.push(`rules[${i}] ampacity requiere m\xE9todo de instalaci\xF3n`);
      if (!isRecord(r.conditions)) errors.push(`rules[${i}] ampacity requiere condiciones de instalaci\xF3n`);
      else {
        if (!["Cu", "Al"].includes(r.conditions.material)) errors.push(`rules[${i}] ampacity requiere material Cu o Al`);
        if (!isText(r.conditions.insulation, 80)) errors.push(`rules[${i}] ampacity requiere aislaci\xF3n`);
        const loaded = Number(r.conditions.loaded);
        if (!Number.isInteger(loaded) || loaded < 1 || loaded > 30) errors.push(`rules[${i}] ampacity requiere conductores cargados entre 1 y 30`);
      }
    }
  }
  if (p.source_refs !== void 0 && (!Array.isArray(p.source_refs) || p.source_refs.length > 500 || p.source_refs.some((x) => typeof x !== "string" || x.length > 1e3))) errors.push("source_refs inv\xE1lido");
  if (p.reviewed_by !== void 0 && (typeof p.reviewed_by !== "string" || p.reviewed_by.length > 160)) errors.push("reviewed_by inv\xE1lido");
  if (p.reviewed_at !== void 0 && p.reviewed_at !== "" && !isDate(p.reviewed_at)) errors.push("reviewed_at inv\xE1lido");
  const allVerified = rules.length > 0 && rules.every((r) => isRecord(r) && r.validation_state === "verified");
  const verified = errors.length === 0 && p.status === "verified" && allVerified && isText(p.reviewed_by, 160) && isDate(p.reviewed_at);
  if (p.status === "verified" && !verified && errors.length === 0) errors.push("status=verified exige reglas verified y metadatos de revisi\xF3n v\xE1lidos");
  return { ok: errors.length === 0, errors, verified: verified && errors.length === 0 };
}
var PROFILE_TEMPLATE = { id: "mi-perfil", name: "Perfil propio (completar)", jurisdiction: "", purpose: "", version: "0.0.1", status: "draft", source_refs: [], reviewed_by: "", reviewed_at: "", rules: [
  { id: "amp-ejemplo", key: "ampacity", value: 0, unit: "A", section_mm2: 2.5, standard_id: "", edition: "", corrigenda: [], clause_or_table: "", method: "", conditions: { material: "Cu", insulation: "", loaded: 2 }, verified_at: "", validation_state: "pending", limitations: "", license_note: "Uso personal; no redistribuir" }
] };

// app-src/src/core/electrical.js
var ENGINE_VERSION = "electropro-engine/0.5.0";
var RHO20 = { Cu: 0.0172413, Al: 0.028264 };
var ALPHA = { Cu: 393e-5, Al: 403e-5 };
var num = (x) => typeof x === "number" && Number.isFinite(x);
var positive = (x) => num(x) && x > 0;
function estimateResistanceOhmPerKm(section, material = "Cu", tempC = 70) {
  const s2 = Number(section);
  if (!(s2 > 0) || !RHO20[material]) return null;
  return RHO20[material] * (1 + ALPHA[material] * (tempC - 20)) / s2 * 1e3;
}
function voltageDrop({ system, Ib, powerFactor, R, X = 0, lengthM, voltageV }) {
  if (!["single", "three"].includes(system) || !positive(Ib) || !positive(powerFactor) || powerFactor > 1 || !positive(R) || !num(X) || X < 0 || !positive(lengthM) || !positive(voltageV))
    throw new RangeError("Ca\xEDda de tensi\xF3n requiere sistema, Ib, R>0, X\u22650, longitud>0 y tensi\xF3n v\xE1lidos");
  const k = system === "single" ? 2 : Math.sqrt(3);
  const phi = Math.acos(powerFactor);
  const dropV = k * Ib * (R / 1e3 * Math.cos(phi) + X / 1e3 * Math.sin(phi)) * lengthM;
  return { dropV, dropPct: dropV / voltageV * 100 };
}
function calculateCircuit(input) {
  const r = {
    inputs: input,
    formulas: [],
    intermediate: {},
    status: "INCOMPLETO",
    normativeProfile: null,
    engineVersion: ENGINE_VERSION,
    missing: [],
    warnings: [],
    checks: [],
    errors: []
  };
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    r.status = "NO CONFORME";
    r.warnings.push("Entrada inv\xE1lida");
    return r;
  }
  const {
    system,
    activePowerW,
    voltageV,
    powerFactor,
    efficiency,
    lengthM,
    resistanceOhmPerKm,
    reactanceOhmPerKm,
    correctionFactors,
    ampacityTable,
    protectionRatingsA,
    voltageDropLimitPercent,
    normativeProfile
  } = input;
  const profileCheck = normativeProfile ? validateProfile(normativeProfile) : null;
  const profileVerified = profileCheck?.verified === true;
  r.normativeProfile = normativeProfile ? { id: normativeProfile.id, version: normativeProfile.version, status: normativeProfile.status } : null;
  if (normativeProfile?.status === "verified" && !profileVerified) r.warnings.push("El perfil declara verificaci\xF3n, pero no supera el esquema de validaci\xF3n; no se trata como verificado");
  if (system !== "single" && system !== "three") r.missing.push("system");
  if (!positive(activePowerW)) r.missing.push("activePowerW>0");
  if (!positive(voltageV)) r.missing.push("voltageV>0");
  if (!(positive(powerFactor) && powerFactor <= 1)) r.missing.push("powerFactor en (0,1]");
  if (r.missing.length) return r;
  if (voltageV < 50 || voltageV > 1500) r.errors.push(`Tensi\xF3n implausible: ${voltageV} V`);
  if (powerFactor < 0.2) r.errors.push(`Factor de potencia implausible: ${powerFactor}`);
  if (activePowerW > 5e6) r.errors.push(`Potencia implausible: ${activePowerW} W`);
  if (r.errors.length) {
    r.status = "NO CONFORME";
    r.warnings.push("Error de entrada: " + r.errors.join("; "));
    return r;
  }
  if (powerFactor < 0.6) r.warnings.push("Factor de potencia muy bajo: verificar dato");
  if (system === "single" && (voltageV < 200 || voltageV > 240)) r.warnings.push("Tensi\xF3n at\xEDpica para monof\xE1sico (verificar que sea fase-neutro)");
  if (system === "three" && (voltageV < 360 || voltageV > 420)) r.warnings.push("Tensi\xF3n at\xEDpica para trif\xE1sico (verificar que sea fase-fase)");
  if (num(lengthM) && lengthM > 500) r.warnings.push("Longitud mayor a 500 m: verificar unidad");
  const eta = positive(efficiency) && efficiency <= 1 ? efficiency : 1;
  const S2 = activePowerW / powerFactor, Q = Math.sqrt(Math.max(0, S2 * S2 - activePowerW * activePowerW));
  r.formulas.push("S=P/cos\u03C6", "Q=\u221A(S\xB2-P\xB2)");
  const Ib = system === "single" ? activePowerW / (voltageV * powerFactor * eta) : activePowerW / (Math.sqrt(3) * voltageV * powerFactor * eta);
  r.formulas.push(system === "single" ? "Ib=P/(V\xB7cos\u03C6\xB7\u03B7) monof\xE1sico" : "Ib=P/(\u221A3\xB7V\xB7cos\u03C6\xB7\u03B7) trif\xE1sico");
  r.intermediate = { S: S2, Q, eta, Ib };
  let Kt = 1, Kg = 1, Ko = 1;
  for (const f2 of correctionFactors || []) {
    if (!positive(f2?.value) || f2.value > 1) {
      r.warnings.push("Factor de correcci\xF3n fuera de (0,1]; se ignora");
      continue;
    }
    if (f2.type === "temperature") Kt *= f2.value;
    else if (f2.type === "grouping") Kg *= f2.value;
    else Ko *= f2.value;
  }
  const K = Kt * Kg * Ko;
  Object.assign(r.intermediate, { Kt, Kg, K });
  r.formulas.push("Iz,ef=Iz\xB7Kt\xB7Kg");
  let rows = Array.isArray(ampacityTable) ? ampacityTable.filter((x) => x && positive(x.section) && positive(x.Iz)).slice().sort((a, b) => a.section - b.section) : [];
  const fixed = positive(input.section);
  if (input.section !== void 0 && input.section !== null && input.section !== "" && !fixed) r.missing.push("section>0");
  if (fixed) {
    const f2 = rows.filter((x) => x.section === input.section);
    if (!f2.length && rows.length) r.missing.push(`ampacityTable (secci\xF3n ${input.section})`);
    rows = f2;
  }
  if (!rows.length && !r.missing.length) r.missing.push("ampacityTable");
  const hasLimit = voltageDropLimitPercent !== void 0 && voltageDropLimitPercent !== null && voltageDropLimitPercent !== "";
  const limit = positive(voltageDropLimitPercent) ? voltageDropLimitPercent : null;
  if (hasLimit && limit === null) r.missing.push("voltageDropLimitPercent>0");
  const lengthValid = positive(lengthM);
  const dropSourcesValid = rows.some((x) => positive(x.R) || positive(resistanceOhmPerKm));
  const xInvalid = reactanceOhmPerKm !== void 0 && reactanceOhmPerKm !== null && reactanceOhmPerKm !== "" && (!num(reactanceOhmPerKm) || reactanceOhmPerKm < 0) || rows.some((x) => x.X !== void 0 && x.X !== null && (!num(x.X) || x.X < 0));
  const profileRowsMatch = rows.length > 0 && rows.every((row) => (normativeProfile?.rules || []).some((rule) => rule.key === "ampacity" && rule.id === row.ruleId && rule.section_mm2 === row.section && rule.value === row.Iz));
  const profileDropMatch = limit !== null && (normativeProfile?.rules || []).some((rule) => rule.key === "dv_limit" && rule.conditions?.circuit === system && rule.value === limit);
  const profileDataVerified = profileVerified && profileRowsMatch && profileDropMatch;
  if (profileVerified && !profileDataVerified) r.warnings.push("Las entradas de ampacidad y ca\xEDda no coinciden con reglas del perfil; el c\xE1lculo no se declara VALIDADO");
  if (limit !== null && !lengthValid) r.missing.push("lengthM>0");
  if (limit !== null && !dropSourcesValid) r.missing.push("resistanceOhmPerKm>0 o R>0 en la tabla");
  if (limit !== null && xInvalid) r.missing.push("reactance X debe ser finita y \u22650");
  if (limit === null && !hasLimit) r.warnings.push("Sin l\xEDmite de ca\xEDda configurado: ca\xEDda no evaluada");
  const finalize = (checks, allOk) => {
    r.warnings.push("Cortocircuito, poder de corte, diferencial, selectividad y puesta a tierra NO evaluados");
    if (checks.some((c) => !c.ok)) r.status = "NO CONFORME";
    else if (r.missing.length) r.status = "INCOMPLETO";
    else if (profileDataVerified && allOk && checks.length >= 3) r.status = "VALIDADO";
    else {
      r.status = "ADVERTENCIA";
      if (!profileDataVerified) r.warnings.push("Sin perfil y entradas normativas coincidentes: no se alcanza VALIDADO");
    }
    return r;
  };
  if (!rows.length) return finalize([], false);
  const prot = Array.isArray(protectionRatingsA) ? protectionRatingsA.filter(positive).sort((a, b) => a - b) : [];
  if (!prot.length) r.warnings.push("Sin protecciones ingresadas: Ib\u2264In\u2264Iz no evaluado");
  const evalRow = (row) => {
    const Iz = row.Iz * K, checks = [];
    let In = null, drop = null;
    checks.push({ rule: "Ib\u2264Iz", ok: Ib <= Iz, expected: `\u2264${Iz.toFixed(2)} A`, got: `${Ib.toFixed(2)} A` });
    if (prot.length) {
      In = prot.find((p) => p >= Ib && p <= Iz) ?? null;
      checks.push({ rule: "Ib\u2264In\u2264Iz", ok: In !== null, expected: `${Ib.toFixed(2)}\u2026${Iz.toFixed(2)} A`, got: In === null ? "sin protecci\xF3n que cumpla" : `${In} A` });
    }
    const R = positive(row.R) ? row.R : positive(resistanceOhmPerKm) ? resistanceOhmPerKm : null;
    const X = row.X !== void 0 && row.X !== null ? num(row.X) && row.X >= 0 ? row.X : null : reactanceOhmPerKm === void 0 || reactanceOhmPerKm === null || reactanceOhmPerKm === "" ? 0 : num(reactanceOhmPerKm) && reactanceOhmPerKm >= 0 ? reactanceOhmPerKm : null;
    if (limit !== null && lengthValid && R !== null && X !== null) {
      drop = voltageDrop({ system, Ib, powerFactor, R, X, lengthM, voltageV });
      checks.push({ rule: "ca\xEDda\u2264l\xEDmite", ok: drop.dropPct <= limit, expected: `\u2264${limit}%`, got: `${drop.dropPct.toFixed(2)}%` });
    }
    return { row, Iz, In, R, drop, checks, ok: checks.every((c) => c.ok) };
  };
  const evals = rows.map(evalRow);
  const pick = evals.find((e) => e.ok) || (fixed ? evals[0] : evals[evals.length - 1]);
  if (!pick.ok && !fixed) r.warnings.push("Ninguna secci\xF3n de la tabla cumple; se muestra la mayor");
  r.checks = pick.checks;
  Object.assign(r.intermediate, { Iz: pick.Iz, IzSection: pick.row.section, protectionCandidate: pick.In, R: pick.R });
  if (pick.drop) {
    r.intermediate.dropV = pick.drop.dropV;
    r.intermediate.dropPct = pick.drop.dropPct;
    r.formulas.push(system === "single" ? "\u0394V=2\xB7Ib\xB7(R\xB7cos\u03C6+X\xB7sen\u03C6)\xB7L" : "\u0394V=\u221A3\xB7Ib\xB7(R\xB7cos\u03C6+X\xB7sen\u03C6)\xB7L", "\u0394V%=\u0394V/V\xB7100");
  }
  return finalize(pick.checks, pick.ok);
}

// app-src/src/core/money.js
var int = (n) => Math.round(Number(n) || 0);
function calculateQuote(lines, options = {}) {
  const currency = options.currency || "ARS";
  const out = (lines || []).map((l) => {
    if (l.currency && l.currency !== currency) throw new Error(`Moneda mixta: ${l.currency} vs ${currency}`);
    const q = Number(l.quantity) || 0, u2 = int(l.unitPriceCents);
    return { ...l, quantity: q, unitPriceCents: u2, totalCents: int(q * u2) };
  });
  const subtotalCents = out.reduce((a, l) => a + l.totalCents, 0);
  const discountCents = Math.min(int(options.discountCents), subtotalCents);
  const base = subtotalCents - discountCents;
  const marginCents = int(base * (Number(options.marginPercent) || 0) / 100);
  const laborCents = int(options.laborCents), extraCents = int(options.extraCents);
  const taxable = base + marginCents + laborCents + extraCents;
  const taxCents = int(taxable * (Number(options.taxPercent) || 0) / 100);
  return {
    currency,
    lines: out,
    subtotalCents,
    discountCents,
    marginCents,
    laborCents,
    extraCents,
    taxCents,
    totalCents: taxable + taxCents,
    order: "subtotal \u2212 descuento + margen s/materiales + mano de obra + extras; impuesto s/total"
  };
}
function formatMoney(cents, currency = "ARS") {
  const v2 = (Number(cents) || 0) / 100;
  try {
    return v2.toLocaleString("es-AR", { style: "currency", currency });
  } catch {
    return `${currency} ${v2.toFixed(2)}`;
  }
}

// app-src/src/core/takeoff.js
var COMPLEXITY = {
  mamposteria: { label: "Mamposter\xEDa (embutido)", hoursFactor: 1, materialFactor: 1 },
  durlock: { label: "Durlock", hoursFactor: 0.85, materialFactor: 1 },
  industrial: { label: "Industrial a la vista", hoursFactor: 1.15, materialFactor: 1.1 },
  reforma: { label: "Reforma / obra existente", hoursFactor: 1.4, materialFactor: 1.1 }
};
var it = (sku, description, qty, unit) => ({ sku, description, qty, unit });
var DEFAULT_RECIPES = {
  ilum: { hours: 0.8, items: [it("caja-octogonal", "Caja octogonal", 1, "u"), it("modulo-interruptor", "M\xF3dulo interruptor (prorrateado)", 0.5, "u"), it("cano-m", "Ca\xF1er\xEDa (m)", 4, "m"), it("fijaciones", "Fijaciones/accesorios", 1, "u")] },
  tc10: { hours: 0.7, items: [it("caja-rectangular", "Caja rectangular", 1, "u"), it("modulo-toma-10a", "M\xF3dulo toma 10 A", 1, "u"), it("tapa-modulo", "Tapa", 1, "u"), it("cano-m", "Ca\xF1er\xEDa (m)", 4, "m"), it("fijaciones", "Fijaciones/accesorios", 1, "u")] },
  tc20: { hours: 0.8, items: [it("caja-rectangular", "Caja rectangular", 1, "u"), it("modulo-toma-20a", "M\xF3dulo toma 20 A", 1, "u"), it("tapa-modulo", "Tapa", 1, "u"), it("cano-m", "Ca\xF1er\xEDa (m)", 5, "m"), it("fijaciones", "Fijaciones/accesorios", 1, "u")] },
  dedicada: { hours: 1.5, items: [it("caja-rectangular", "Caja rectangular", 1, "u"), it("modulo-toma-20a", "M\xF3dulo toma 20 A", 1, "u"), it("termica-unip", "T\xE9rmica en tablero", 1, "u"), it("cano-m", "Ca\xF1er\xEDa (m)", 8, "m")] },
  tablero: { hours: 4, items: [it("gabinete-tablero", "Gabinete de tablero", 1, "u"), it("diferencial", "Interruptor diferencial", 1, "u"), it("termica-unip", "T\xE9rmicas", 4, "u")] }
};

// app-src/src/core/pricing.js
var ZONES = ["CABA", "GBA", "Interior", "Costa Atl\xE1ntica", "C\xF3rdoba", "Otra"];
var CURRENCIES = ["ARS", "USD"];
var priceListId = (zone, currency) => `${zone}|${currency}`;
function newPriceList({ zone = "CABA", currency = "ARS", validFrom = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) } = {}) {
  return { id: priceListId(zone, currency), zone, currency, validFrom, laborRateCentsPerHour: 0, items: {} };
}

// app-src/src/core/loadLibrary.js
var LOAD_LIBRARY = [
  { id: "led", name: "Luminaria LED (10 W)", P: 10, pf: 0.9, start: 1 },
  { id: "tc-general", name: "Toma uso general (carga asumida 200 W)", P: 200, pf: 0.9, start: 1 },
  { id: "aa-2250", name: "Aire acond. inverter 2250 fg", P: 800, pf: 0.9, start: 1.2 },
  { id: "aa-3000", name: "Aire acond. inverter 3000 fg", P: 1100, pf: 0.9, start: 1.2 },
  { id: "aa-4500", name: "Aire acond. inverter 4500 fg", P: 1700, pf: 0.9, start: 1.2 },
  { id: "termotanque", name: "Termotanque el\xE9ctrico", P: 1500, pf: 1, start: 1 },
  { id: "horno", name: "Horno el\xE9ctrico", P: 2500, pf: 1, start: 1 },
  { id: "pava", name: "Pava el\xE9ctrica", P: 2e3, pf: 1, start: 1 },
  { id: "microondas", name: "Microondas", P: 1200, pf: 0.9, start: 1 },
  { id: "lavarropas", name: "Lavarropas", P: 500, pf: 0.8, start: 2 },
  { id: "bomba-05hp", name: "Bomba 1/2 HP", P: 450, pf: 0.8, start: 5 },
  { id: "bomba-1hp", name: "Bomba 1 HP", P: 900, pf: 0.8, start: 5 }
];
var getLoad = (id) => LOAD_LIBRARY.find((l) => l.id === id) || null;
function sumLoads(entries) {
  let P = 0, Q = 0, maxStart = 1;
  for (const e of entries || []) {
    const l = getLoad(e.id);
    if (!l) continue;
    const q = Number(e.qty) || 0;
    P += l.P * q;
    Q += l.P * q * Math.tan(Math.acos(l.pf));
    maxStart = Math.max(maxStart, l.start);
  }
  const S2 = Math.hypot(P, Q);
  return { P, Q, S: S2, pf: S2 > 0 ? P / S2 : 1, maxStart };
}

// app-src/src/core/topology.js
function buildTopology(nodes) {
  const byId = /* @__PURE__ */ new Map();
  for (const n of nodes || []) {
    if (byId.has(n.id)) throw new Error("ID duplicado: " + n.id);
    byId.set(n.id, { ...n, children: [] });
  }
  const roots = [];
  for (const n of byId.values()) {
    if (n.parentId == null || n.parentId === "") roots.push(n);
    else {
      const p = byId.get(n.parentId);
      if (!p) throw new Error(`Padre inexistente: ${n.parentId}`);
      p.children.push(n);
    }
  }
  let seen = 0;
  const stack = [...roots];
  while (stack.length) {
    const n = stack.pop();
    seen++;
    stack.push(...n.children);
  }
  if (seen !== byId.size) throw new Error("Ciclo en la topolog\xEDa");
  return { roots, byId };
}
function propagateLoads(top) {
  const res = /* @__PURE__ */ new Map();
  const walk = (n) => {
    const pf = Number(n.pf) > 0 && Number(n.pf) <= 1 ? Number(n.pf) : 1;
    const own = Number(n.loadW) || 0;
    let P = own, Q = own * Math.tan(Math.acos(pf));
    let sp = 0, sq = 0;
    for (const c of n.children) {
      const r = walk(c);
      sp += r.P;
      sq += r.Q;
    }
    const kd = n.kd == null ? 1 : Number(n.kd);
    P += kd * sp;
    Q += kd * sq;
    const S2 = Math.hypot(P, Q);
    const out = { P, Q, S: S2, pf: S2 > 0 ? P / S2 : 1, kd };
    res.set(n.id, out);
    return out;
  };
  for (const r of top.roots) walk(r);
  return res;
}

// app-src/src/core/suggestions.js
var COMMERCIAL_SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95];
function suggestSection({ system, Ib, powerFactor, lengthM, voltageV, limitPercent, material = "Cu", tempC = 70 }) {
  for (const s2 of COMMERCIAL_SECTIONS) {
    const R = estimateResistanceOhmPerKm(s2, material, tempC);
    const d = voltageDrop({ system, Ib, powerFactor, R, lengthM, voltageV });
    if (d.dropPct <= limitPercent) return { section: s2, dropPct: d.dropPct, estimated: true };
  }
  return null;
}
function analyzeCircuit(circuit, result, loads = []) {
  const out = [];
  const inter = result?.intermediate || {};
  const add = (level, code, text2) => out.push({ level, code, text: text2 });
  const dropCheck = (result?.checks || []).find((c) => c.rule === "ca\xEDda\u2264l\xEDmite");
  if (dropCheck && !dropCheck.ok && inter.Ib && circuit.lengthM > 0) {
    const lim = parseFloat(String(dropCheck.expected).replace(/[^\d.]/g, ""));
    const s2 = suggestSection({ system: circuit.system, Ib: inter.Ib, powerFactor: circuit.powerFactor, lengthM: circuit.lengthM, voltageV: circuit.voltageV, limitPercent: lim, material: circuit.material || "Cu" });
    add("aviso", "DROP", `Ca\xEDda ${dropCheck.got} supera ${dropCheck.expected} en ${circuit.lengthM} m.` + (s2 ? ` Con ${s2.section} mm\xB2 la ca\xEDda estimada (R f\xEDsica, no tabla) ser\xEDa \u2248${s2.dropPct.toFixed(2)}%. Verificar con su tabla.` : " Ninguna secci\xF3n comercial estimada alcanza; revisar recorrido/tensi\xF3n."));
  }
  if (inter.Iz && inter.protectionCandidate) {
    const u2 = inter.protectionCandidate / inter.Iz;
    if (u2 > 0.9) add("aviso", "MARGIN", `La protecci\xF3n (${inter.protectionCandidate} A) usa ${(u2 * 100).toFixed(0)}% de Iz efectiva: margen escaso.`);
  }
  if (inter.protectionCandidate && inter.Ib && inter.Ib / inter.protectionCandidate > 0.8) add("info", "LOADED", `Ib es ${(inter.Ib / inter.protectionCandidate * 100).toFixed(0)}% de In: circuito muy cargado.`);
  const big = loads.filter((l) => l.P >= 1500);
  if (big.length >= 2) add("aviso", "HEAVY", `Hay ${big.length} cargas \u22651500 W en el mismo circuito (${big.map((b) => b.name).join(", ")}): considerar l\xEDneas dedicadas.`);
  const motor = loads.find((l) => l.start >= 3);
  if (motor) add("info", "START", `${motor.name}: arranque \u2248${motor.start}\xD7 nominal; verificar curva de protecci\xF3n y ca\xEDda en arranque.`);
  if (result?.status === "INCOMPLETO") add("info", "INCOMPLETE", "Faltan datos: " + (result.missing || []).join(", "));
  return out;
}

// app-src/src/ui/dom.js
var escapeHTML = (s2) => String(s2 ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var $ = (sel, root = typeof document !== "undefined" ? document : null) => root ? root.querySelector(sel) : null;

// app-src/src/core/geometry.js
var r3 = (x) => Math.round(x * 1e3) / 1e3;
var dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
var polylineLength = (pts) => {
  let s2 = 0;
  for (let i = 1; i < (pts || []).length; i++) s2 += dist(pts[i - 1], pts[i]);
  return r3(s2);
};
var snap = (v2, step) => step > 0 ? r3(Math.round(v2 / step) * step) : r3(v2);
var snapPoint = (p, step) => ({ x: snap(p.x, step), y: snap(p.y, step) });
var toScreen = (p, view) => ({ x: p.x * view.k + view.ox, y: p.y * view.k + view.oy });
var toWorld = (s2, view) => ({ x: (s2.x - view.ox) / view.k, y: (s2.y - view.oy) / view.k });
function zoomAt(view, screenPt, factor, min = 4, max = 400) {
  const w = toWorld(screenPt, view);
  const k = Math.min(max, Math.max(min, view.k * factor));
  return { k, ox: screenPt.x - w.x * k, oy: screenPt.y - w.y * k };
}
function manhattan(a, b, xFirst = true) {
  if (a.x === b.x || a.y === b.y) return [{ ...a }, { ...b }];
  return [{ ...a }, xFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y }, { ...b }];
}
function pointSegDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  if (l2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}
var pointInRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
var interiorVertices = (pts) => Math.max(0, (pts || []).length - 2);
function dedupePoints(pts, eps = 1e-6) {
  const o = [];
  for (const p of pts) {
    const l = o[o.length - 1];
    if (!l || dist(l, p) > eps) o.push({ x: p.x, y: p.y });
  }
  return o;
}
function bounds(points) {
  if (!points.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// app-src/src/core/planModel.js
var ELEMENT_TYPES = {
  ilum: { label: "Boca de iluminaci\xF3n", short: "L" },
  tc10: { label: "Tomacorriente 10 A", short: "T" },
  tc20: { label: "Tomacorriente 20 A", short: "T20" },
  interruptor: { label: "Interruptor", short: "I" },
  caja: { label: "Caja de paso", short: "C" },
  subida: { label: "Subida/bajada entre plantas", short: "S" },
  tablero: { label: "Tablero", short: "TP" }
};
var CONDUITS = ['5/8"', '3/4"', '1"', '1 1/4"'];
var ROUTE_LEVELS = { techo: "Por techo", zocalo: "Por z\xF3calo/piso" };
var CIRCUIT_COLORS = ["#ef4444", "#3b82f6", "#a855f7", "#22c55e", "#f59e0b", "#06b6d4", "#ec4899", "#84cc16"];
var circuitColor = (i) => CIRCUIT_COLORS[(i % CIRCUIT_COLORS.length + CIRCUIT_COLORS.length) % CIRCUIT_COLORS.length];
var createPlan = () => ({ v: 3, seq: 0, rooms: [], elements: [], routes: [], settings: { snapM: 0.1, wallHeightM: 2.6 } });
var nid = (plan, p) => `${p}${++plan.seq}`;
function addRoom(plan, rect, name) {
  if (!(rect.w >= 0.3 && rect.h >= 0.3)) throw new Error("Ambiente demasiado peque\xF1o (m\xEDn. 0,3 m)");
  const r = { id: nid(plan, "a"), name: name || `Ambiente ${plan.rooms.length + 1}`, x: rect.x, y: rect.y, w: rect.w, h: rect.h };
  plan.rooms.push(r);
  return r;
}
function addElement(plan, type, pos, circuitId = null) {
  if (!ELEMENT_TYPES[type]) throw new Error("Tipo de elemento desconocido: " + type);
  const e = { id: nid(plan, "e"), type, x: pos.x, y: pos.y, circuitId: type === "tablero" ? null : circuitId };
  plan.elements.push(e);
  return e;
}
function addRoute(plan, points, circuitId, props = {}) {
  const pts = dedupePoints(points);
  if (pts.length < 2) throw new Error("Un recorrido necesita al menos 2 puntos distintos");
  const r = { id: nid(plan, "r"), circuitId: circuitId || null, points: pts, conduit: props.conduit || '3/4"', level: props.level || "techo" };
  plan.routes.push(r);
  return r;
}
function removeById(plan, id) {
  for (const k of ["rooms", "elements", "routes"]) {
    const i = plan[k].findIndex((x) => x.id === id);
    if (i >= 0) {
      plan[k].splice(i, 1);
      return k;
    }
  }
  return null;
}
function findById(plan, id) {
  for (const k of ["rooms", "elements", "routes"]) {
    const x = plan[k].find((x2) => x2.id === id);
    if (x) return { kind: k, item: x };
  }
  return null;
}
function hitTest(plan, p, tolM = 0.25) {
  let best = null, bd = tolM;
  for (const e of plan.elements) {
    const d = dist(p, e);
    if (d <= bd) {
      bd = d;
      best = { kind: "elements", id: e.id };
    }
  }
  if (best) return best;
  for (const r of plan.routes) for (let i = 1; i < r.points.length; i++) {
    const d = pointSegDist(p, r.points[i - 1], r.points[i]);
    if (d <= bd) {
      bd = d;
      best = { kind: "routes", id: r.id };
    }
  }
  if (best) return best;
  for (let i = plan.rooms.length - 1; i >= 0; i--) if (pointInRect(p, plan.rooms[i])) return { kind: "rooms", id: plan.rooms[i].id };
  return null;
}
var routeLengthM = (r) => polylineLength(r.points);
function lengthsByCircuit(plan) {
  const o = {};
  for (const r of plan.routes) {
    const k = r.circuitId || "(sin circuito)";
    o[k] = Math.round(((o[k] || 0) + routeLengthM(r)) * 1e3) / 1e3;
  }
  return o;
}
function planBounds(plan) {
  const pts = [];
  for (const r of plan.rooms) {
    pts.push({ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y + r.h });
  }
  for (const e of plan.elements) pts.push(e);
  for (const r of plan.routes) pts.push(...r.points);
  return bounds(pts);
}
function validatePlan(plan, circuitIds = []) {
  const issues = [];
  const ids = new Set(circuitIds);
  for (const e of plan.elements) {
    if (e.type !== "tablero" && !e.circuitId) issues.push({ level: "aviso", ref: e.id, text: `${ELEMENT_TYPES[e.type].label} sin circuito asignado` });
    else if (e.circuitId && !ids.has(e.circuitId)) issues.push({ level: "error", ref: e.id, text: `Elemento ${e.id} referencia un circuito inexistente` });
  }
  for (const r of plan.routes) {
    if (r.points.length < 2 || routeLengthM(r) <= 0) issues.push({ level: "error", ref: r.id, text: `Recorrido ${r.id} sin longitud` });
    if (!r.circuitId) issues.push({ level: "aviso", ref: r.id, text: `Recorrido ${r.id} sin circuito asignado` });
    else if (!ids.has(r.circuitId)) issues.push({ level: "error", ref: r.id, text: `Recorrido ${r.id} referencia un circuito inexistente` });
  }
  const seen = /* @__PURE__ */ new Set();
  for (const r of plan.routes) for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i];
    const k = [a.x, a.y, b.x, b.y].join(",");
    const k2 = [b.x, b.y, a.x, a.y].join(",");
    if (seen.has(k) || seen.has(k2)) issues.push({ level: "aviso", ref: r.id, text: `Tramo duplicado en ${r.id}` });
    seen.add(k);
  }
  if (!plan.elements.some((e) => e.type === "tablero") && plan.routes.length) issues.push({ level: "aviso", ref: "plan", text: "El plano no tiene tablero" });
  return issues;
}
var History = class {
  constructor(limit = 60) {
    this.u = [];
    this.r = [];
    this.limit = limit;
  }
  push(plan) {
    this.u.push(JSON.stringify(plan));
    if (this.u.length > this.limit) this.u.shift();
    this.r = [];
  }
  undo(cur) {
    if (!this.u.length) return null;
    this.r.push(JSON.stringify(cur));
    return JSON.parse(this.u.pop());
  }
  redo(cur) {
    if (!this.r.length) return null;
    this.u.push(JSON.stringify(cur));
    return JSON.parse(this.r.pop());
  }
  get canUndo() {
    return this.u.length > 0;
  }
  get canRedo() {
    return this.r.length > 0;
  }
};
var FLOOR_BASE = "base";
function floorsOf(p) {
  const base = { id: FLOOR_BASE, name: p.baseFloorName || "Planta baja", elevationM: 0, heightM: p.plan?.settings?.wallHeightM || 2.6, plan: p.plan };
  return [base, ...(p.upperFloors || []).map((f2) => ({ heightM: 2.6, ...f2 }))];
}
var planOf = (p, id) => !id || id === FLOOR_BASE ? p.plan : (p.upperFloors || []).find((f2) => f2.id === id)?.plan;
function addFloor(p, name, heightM = 2.6) {
  p.upperFloors = p.upperFloors || [];
  if (p.upperFloors.length >= 20) throw new Error("M\xE1ximo 20 plantas superiores");
  const fl = floorsOf(p);
  const last = fl[fl.length - 1];
  const f2 = { id: `f${p.upperFloors.length + 1}-${Math.random().toString(36).slice(2, 5)}`, name: name || `Planta ${p.upperFloors.length + 1}`, elevationM: Math.round((last.elevationM + last.heightM) * 100) / 100, heightM, plan: createPlan() };
  p.upperFloors.push(f2);
  return f2;
}
function lengthsByCircuitAll(p) {
  const o = {};
  for (const f2 of floorsOf(p)) for (const [k, v2] of Object.entries(lengthsByCircuit(f2.plan))) o[k] = Math.round(((o[k] || 0) + v2) * 1e3) / 1e3;
  return o;
}

// app-src/src/core/takeoffPlan.js
var DEFAULT_RULES = {
  heights: { wallM: 2.6, zocaloM: 0.15, interruptor: 1.1, tc10: 0.3, tc20: 0.3, tablero: 1.6 },
  reservePerBoxM: 0.15,
  fixEveryM: 1,
  nearM: 0.15,
  wasteConduitPercent: 10,
  differentialPerBoard: true,
  returnColor: "retorno",
  defaultConduit: '3/4"',
  hoursPerElement: { ilum: 0.5, tc10: 0.5, tc20: 0.6, interruptor: 0.4, caja: 0.3, tablero: 4, subida: 0.5 },
  hoursPerM: 0.1
};
var COLOR_DEFAULT = { fase: "marron", fase2: "negro", fase3: "rojo", neutro: "celeste", pe: "verde-amarillo" };
function defaultConductors(c) {
  const out = c.system === "three" ? [{ role: "fase", color: COLOR_DEFAULT.fase }, { role: "fase", color: COLOR_DEFAULT.fase2 }, { role: "fase", color: COLOR_DEFAULT.fase3 }, { role: "neutro", color: COLOR_DEFAULT.neutro }] : [{ role: "fase", color: COLOR_DEFAULT.fase }, { role: "neutro", color: COLOR_DEFAULT.neutro }];
  if (c.includePE !== false) out.push({ role: "pe", color: COLOR_DEFAULT.pe });
  return out;
}
function rubroFor(sku) {
  if (sku.startsWith("cable-")) return "Cableado";
  if (/^(canio|curva|fijaciones)/.test(sku)) return "Canalizaci\xF3n";
  if (/^(caja|modulo|tapa)/.test(sku)) return "Cajas y accesorios";
  if (/^(termica|diferencial)/.test(sku)) return "Protecciones";
  if (sku.startsWith("gabinete")) return "Tableros";
  if (sku === "mano-de-obra") return "Mano de obra";
  return "Adicionales";
}
var hash = (s2) => {
  let h = 5381;
  for (let i = 0; i < s2.length; i++) h = (h << 5) + h + s2.charCodeAt(i) >>> 0;
  return h.toString(36);
};
function planHash(project) {
  const cs = (project.circuits || []).map((c) => [c.id, c.section, c.protections, c.system, c.includePE, c.poles, c.curve, c.board, c.result?.intermediate?.IzSection, c.result?.intermediate?.protectionCandidate]);
  return hash(JSON.stringify([project.plan, project.upperFloors, cs, project.complexity, project.wastePercent]));
}
var roundBuy = (unit, q) => unit === "m" ? Math.ceil(q - 1e-9) : unit === "h" ? Math.ceil(q * 2 - 1e-9) / 2 : Math.ceil(q - 1e-9);
function computeMaterials(project, rules = DEFAULT_RULES) {
  const R = { ...DEFAULT_RULES, ...rules, heights: { ...DEFAULT_RULES.heights, ...rules.heights || {} }, hoursPerElement: { ...DEFAULT_RULES.hoursPerElement, ...rules.hoursPerElement || {} } };
  const circuits = project.circuits || [];
  const floors = floorsOf(project).map((f2) => ({ ...f2, H: f2.id === FLOOR_BASE ? R.heights.wallM : f2.heightM || R.heights.wallM }));
  const fl = new Map(floors.map((f2) => [f2.id, f2]));
  const els = floors.flatMap((f2) => f2.plan.elements.map((e) => ({ ...e, floor: f2, k: `${f2.id}:${e.id}` })));
  const rts = floors.flatMap((f2) => f2.plan.routes.map((r) => ({ ...r, floor: f2, k: `${f2.id}:${r.id}` })));
  const map = /* @__PURE__ */ new Map(), pending = [], issues = [];
  const wasteCable = Number(project.wastePercent) || 0;
  const add = (sku, description, unit, qty, waste, ref) => {
    if (!(qty > 0)) return;
    let l = map.get(sku);
    if (!l) {
      l = { key: sku, sku, description, unit, rubro: rubroFor(sku), calcQty: 0, wastePercent: waste, refs: [], override: null };
      map.set(sku, l);
    }
    l.calcQty += qty;
    l.refs.push({ ...ref, qty: Math.round(qty * 1e3) / 1e3 });
  };
  const levelH = (r) => r.level === "zocalo" ? R.heights.zocaloM : r.floor.H;
  const elH = (e) => e.type === "ilum" || e.type === "caja" ? e.floor.H : R.heights[e.type] ?? e.floor.H;
  const near = (e, r) => e.floor === r.floor && r.points.slice(1).some((p, i) => pointSegDist(e, r.points[i], p) <= R.nearM);
  const dropByRoute = /* @__PURE__ */ new Map();
  let totalRouteM = 0;
  for (const c of circuits) {
    const routes = rts.filter((r) => r.circuitId === c.id);
    const assigned = /* @__PURE__ */ new Set();
    for (const r of routes) dropByRoute.set(r.k, 0);
    const cand = els.filter((e) => e.circuitId === c.id || e.type === "tablero");
    for (const e of cand) {
      const host = routes.find((r) => near(e, r));
      if (!host) {
        if (e.type !== "tablero" && e.type !== "subida") issues.push({ level: "aviso", ref: e.id, text: `Elemento ${e.id} (${c.name}, ${e.floor.name}) no toca ning\xFAn recorrido del circuito: sin bajada computada` });
        continue;
      }
      if (assigned.has(e.k)) continue;
      assigned.add(e.k);
      dropByRoute.set(host.k, dropByRoute.get(host.k) + Math.abs(levelH(host) - elH(e)));
    }
    if (!routes.length) {
      pending.push({ circuitId: c.id, text: `${c.name}: sin recorrido dibujado; cableado y canalizaci\xF3n pendientes` });
      continue;
    }
    if (!cand.some((e) => e.type === "tablero" && routes.some((r) => near(e, r)))) issues.push({ level: "aviso", ref: c.id, text: `${c.name}: el recorrido no llega al tablero` });
    const horiz = routes.reduce((a, r) => a + polylineLength(r.points), 0);
    const drops = routes.reduce((a, r) => a + dropByRoute.get(r.k), 0);
    totalRouteM += horiz;
    const boxes = els.filter((e) => e.circuitId === c.id && e.type !== "tablero" && e.type !== "subida").length;
    const reserve = R.reservePerBoxM * (boxes + 1);
    let rise = 0;
    const risers = els.filter((e) => e.circuitId === c.id && e.type === "subida");
    for (const s2 of risers) {
      const to = fl.get(s2.toFloor);
      if (!to) {
        issues.push({ level: "aviso", ref: s2.id, text: `Subida ${s2.id} (${c.name}) sin planta destino` });
        continue;
      }
      rise += Math.abs(s2.floor.elevationM - to.elevationM) + 2 * R.reservePerBoxM;
      add(`canio-${R.defaultConduit}`, `Ca\xF1o corrugado ${R.defaultConduit}`, "m", Math.abs(s2.floor.elevationM - to.elevationM), R.wasteConduitPercent, { circuitId: c.id, basis: `subida ${s2.id}: ${s2.floor.name} -> ${to.name}` });
    }
    const perConductor = horiz + drops + reserve + rise;
    const section = c.section || c.result?.intermediate?.IzSection || null;
    const basis = `horiz ${horiz.toFixed(2)} + bajadas ${drops.toFixed(2)} + reserva ${reserve.toFixed(2)}${rise ? ` + subidas ${rise.toFixed(2)}` : ""} m`;
    if (!section) pending.push({ circuitId: c.id, text: `${c.name}: sin secci\xF3n definida; cableado pendiente` });
    else {
      for (const k of c.conductors && c.conductors.length ? c.conductors : defaultConductors(c))
        add(`cable-${section}-${k.color}`, `Cable ${String(section).replace(".", ",")} mm\xB2 ${k.color}`, "m", perConductor, wasteCable, { circuitId: c.id, basis: `${k.role}: ${basis}` });
      let ret = 0;
      const refs = [];
      for (const sw of els.filter((e) => e.circuitId === c.id && e.type === "interruptor" && Array.isArray(e.controls)))
        for (const id of sw.controls) {
          const lamp = els.find((e) => e.floor === sw.floor && e.id === id);
          if (!lamp) continue;
          const len = Math.abs(lamp.x - sw.x) + Math.abs(lamp.y - sw.y) + Math.abs(sw.floor.H - R.heights.interruptor);
          ret += len;
          refs.push(`${sw.id}->${lamp.id}`);
        }
      if (ret > 0) add(`cable-${section}-${R.returnColor}`, `Cable ${String(section).replace(".", ",")} mm\xB2 ${R.returnColor} (retornos)`, "m", ret, wasteCable, { circuitId: c.id, basis: `retornos ${refs.join(", ")} (Manhattan + bajada)` });
    }
    for (const r of routes) {
      const len = polylineLength(r.points) + dropByRoute.get(r.k);
      add(`canio-${r.conduit}`, `Ca\xF1o corrugado ${r.conduit}`, "m", len, R.wasteConduitPercent, { circuitId: c.id, basis: `recorrido ${r.id} (${r.floor.name}): ${polylineLength(r.points).toFixed(2)} + bajadas ${dropByRoute.get(r.k).toFixed(2)} m` });
      add("curva", "Curva/accesorio de canalizaci\xF3n", "u", interiorVertices(r.points), 0, { circuitId: c.id, basis: `v\xE9rtices interiores de ${r.id}` });
      add("fijaciones", "Fijaciones/abrazaderas", "u", Math.ceil(len / R.fixEveryM), 0, { circuitId: c.id, basis: `1 cada ${R.fixEveryM} m` });
    }
    const In = c.result?.intermediate?.protectionCandidate ?? Number(String(c.protections || "").split(/[,\s;]+/).map(Number).find((x) => x > 0));
    if (!(In > 0)) pending.push({ circuitId: c.id, text: `${c.name}: protecci\xF3n sin definir` });
    else {
      const poles = c.poles || (c.system === "three" ? 3 : 1), curve = c.curve || "C";
      add(`termica-${poles}P-${In}A-${curve}`, `Interruptor termomagn\xE9tico ${poles}P ${In} A curva ${curve}`, "u", 1, 0, { circuitId: c.id, basis: c.result?.intermediate?.protectionCandidate ? "protecci\xF3n candidata del c\xE1lculo" : "propuesta del usuario (no verificada)" });
    }
  }
  for (const e of els) {
    const ref = { elementId: e.id, circuitId: e.circuitId, basis: `elemento ${e.type} (${e.floor.name})` };
    if (e.type === "ilum") add("caja-octogonal", "Caja octogonal", "u", 1, 0, ref);
    if (["interruptor", "tc10", "tc20"].includes(e.type)) add("caja-rectangular", "Caja rectangular", "u", 1, 0, ref);
    if (e.type === "caja") add("caja-paso", "Caja de paso", "u", 1, 0, ref);
    if (e.type === "interruptor") add("modulo-interruptor", "M\xF3dulo interruptor", "u", 1, 0, ref);
    if (e.type === "tc10") add("modulo-toma-10a", "M\xF3dulo toma 10 A", "u", 1, 0, ref);
    if (e.type === "tc20") add("modulo-toma-20a", "M\xF3dulo toma 20 A", "u", 1, 0, ref);
    if (["interruptor", "tc10", "tc20"].includes(e.type)) add("tapa-modulo", "Tapa de m\xF3dulo", "u", 1, 0, ref);
    if (e.type === "tablero") add("gabinete-tablero", "Gabinete de tablero", "u", 1, 0, ref);
  }
  if (circuits.length && !els.some((e) => e.type === "tablero")) issues.push({ level: "aviso", ref: "plan", text: "Sin tablero en el plano: gabinete no computado" });
  if (R.differentialPerBoard) {
    const boards = new Set(circuits.filter((c) => rts.some((r) => r.circuitId === c.id)).map((c) => c.board || "TP"));
    if (boards.size) add("diferencial", "Interruptor diferencial (calibre y sensibilidad a definir)", "u", boards.size, 0, { basis: `1 por tablero: ${[...boards].join(", ")}` });
  }
  const cx = COMPLEXITY[project.complexity]?.hoursFactor ?? 1;
  let hours = 0;
  for (const e of els) hours += R.hoursPerElement[e.type] || 0;
  hours = (hours + totalRouteM * R.hoursPerM) * cx;
  add("mano-de-obra", "Mano de obra (estimada)", "h", hours, 0, { basis: `elementos + ${R.hoursPerM} h/m x complejidad ${cx}` });
  const lines = [...map.values()].map((l) => ({ ...l, calcQty: Math.round(l.calcQty * 1e3) / 1e3, suggestedQty: roundBuy(l.unit, l.calcQty * (1 + l.wastePercent / 100)) }));
  const order = ["Canalizaci\xF3n", "Cableado", "Cajas y accesorios", "Protecciones", "Tableros", "Mano de obra", "Adicionales"];
  lines.sort((a, b) => order.indexOf(a.rubro) - order.indexOf(b.rubro) || a.sku.localeCompare(b.sku));
  return { lines, pending, issues, planHash: planHash(project), rules: R };
}
var finalQty = (l) => l.override != null ? Number(l.override) : l.suggestedQty;
function mergeWithManual(prev = [], next = []) {
  const old = new Map(prev.map((l) => [l.key, l]));
  const seen = /* @__PURE__ */ new Set();
  const lines = next.map((n) => {
    seen.add(n.key);
    const o = old.get(n.key);
    if (o && o.override != null) return { ...n, override: o.override, stale: o.calcQty !== n.calcQty, prevCalcQty: o.calcQty };
    return { ...n, override: null, stale: false };
  });
  const dropped = prev.filter((l) => !seen.has(l.key) && l.override != null);
  return { lines, dropped };
}

// app-src/src/data/validation.js
var MAX_IMPORT_BYTES = 10 * 1024 * 1024;
var MAX_PROJECTS = 1e3;
var MAX_CIRCUITS = 1e3;
var MAX_MATERIALS = 5e3;
var MAX_HISTORY = 1e4;
var FORBIDDEN_KEYS = /* @__PURE__ */ new Set(["__proto__", "prototype", "constructor"]);
var SUPPORTED_CURRENCIES = /* @__PURE__ */ new Set(["ARS", "USD", "EUR", "CLP", "UYU"]);
var ALLOWED_ROOT = /* @__PURE__ */ new Set(["schema", "exportedAt", "projects", "profile"]);
var ALLOWED_PROJECT = /* @__PURE__ */ new Set(["id", "name", "client", "siteAddress", "notes", "createdAt", "updatedAt", "engineVersion", "normativeProfileSnapshot", "circuits", "materials", "quote", "history"]);
var ALLOWED_CIRCUIT = /* @__PURE__ */ new Set(["id", "name", "system", "activePowerW", "voltageV", "powerFactor", "efficiency", "lengthM", "conductorMaterial", "resistanceOhmPerKm", "reactanceOhmPerKm", "loadedConductors", "ampacityTable", "correctionFactors", "voltageDropLimitPercent", "protectionRatingsA", "calculationSnapshot", "dataSource"]);
var ALLOWED_MATERIAL = /* @__PURE__ */ new Set(["id", "code", "description", "category", "unit", "brand", "supplier", "unitPriceCents", "currency", "updatedAt", "quantity", "quantitySource", "adjustmentReason", "quantityAdjustmentReason", "priceProvenance", "source"]);
var ALLOWED_QUOTE = /* @__PURE__ */ new Set(["currency", "discountPercent", "taxPercent", "marginPercent", "laborCents", "additionalCents", "terms", "validity", "notes", "versions"]);
var ALLOWED_VERSION = /* @__PURE__ */ new Set(["id", "issuedAt", "currency", "lines", "items", "totals", "terms", "validity", "notes", "project", "profile"]);
var ALLOWED_PROFILE = /* @__PURE__ */ new Set(["company", "contact", "email", "phone", "license", "currency"]);
var ALLOWED_CALC = /* @__PURE__ */ new Set(["engineVersion", "status", "errors", "warnings", "missing", "checks", "formulas", "inputs", "currentA", "apparentVA", "reactiveVar", "activeW", "voltageDrop", "correctionFactorTotal", "sectionCandidate", "protectionCandidateA", "normativeProfile"]);
var ALLOWED_CHECK = /* @__PURE__ */ new Set(["id", "label", "passed", "detail"]);
var ALLOWED_DROP = /* @__PURE__ */ new Set(["volts", "percent", "referenceVoltageV", "model", "resistanceOhmPerKm", "reactanceOhmPerKm"]);
var ALLOWED_SECTION = /* @__PURE__ */ new Set(["sectionMm2", "baseIzA", "correctedIzA"]);
var ALLOWED_TOTALS = /* @__PURE__ */ new Set(["currency", "items", "materialsCents", "laborCents", "additionalCents", "subtotalCents", "discountPercent", "discountCents", "marginPercent", "marginCents", "taxPercent", "taxCents", "totalCents"]);
var ALLOWED_LINE = /* @__PURE__ */ new Set(["id", "description", "quantity", "unit", "unitPriceCents", "lineCents", "currency"]);
function fail(path, reason) {
  throw new TypeError(`Importaci\xF3n inv\xE1lida en ${path}: ${reason}. No se modificaron los datos locales.`);
}
function record(value, path) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) fail(path, "se esperaba un objeto");
  return value;
}
function allowedKeys(value, allow, path) {
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) fail(`${path}.${key}`, "clave no permitida");
    if (!allow.has(key)) fail(`${path}.${key}`, "campo no reconocido para el esquema v1");
  }
}
function stringField(value, key, path, max, required = false) {
  if (!(key in value)) {
    if (required) fail(`${path}.${key}`, "campo obligatorio");
    return;
  }
  if (typeof value[key] !== "string" || value[key].length > max || required && !value[key].trim()) fail(`${path}.${key}`, `debe ser texto${required ? " no vac\xEDo" : ""} de hasta ${max} caracteres`);
}
function numberField(value, key, path, { min = -1e15, max = 1e15, nullable = false, required = false, integer = false } = {}) {
  if (!(key in value)) {
    if (required) fail(`${path}.${key}`, "campo obligatorio");
    return;
  }
  const n = value[key];
  if (nullable && n === null) return;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max || integer && !Number.isInteger(n)) fail(`${path}.${key}`, `valor num\xE9rico fuera de rango (${min} a ${max})`);
}
function arrayField(value, key, path, max) {
  if (!(key in value)) return void 0;
  if (!Array.isArray(value[key]) || value[key].length > max) fail(`${path}.${key}`, `se esperaba una lista de hasta ${max} elementos`);
  return value[key];
}
function currencyField(value, key, path) {
  if (!(key in value) || value[key] == null) return;
  if (typeof value[key] !== "string" || !SUPPORTED_CURRENCIES.has(value[key].toUpperCase())) fail(`${path}.${key}`, "c\xF3digo de moneda no admitido");
}
function dateField(value, key, path) {
  if (!(key in value) || value[key] == null || value[key] === "") return;
  if (typeof value[key] !== "string" || value[key].length > 40 || !Number.isFinite(Date.parse(value[key]))) fail(`${path}.${key}`, "fecha inv\xE1lida");
}
function trimLegacyNestedCalculationSnapshots(project) {
  if (!project || typeof project !== "object" || !Array.isArray(project.circuits)) return;
  for (const circuit of project.circuits) {
    const inputs = circuit?.calculationSnapshot?.inputs;
    if (inputs && typeof inputs === "object" && !Array.isArray(inputs) && Object.hasOwn(inputs, "calculationSnapshot")) delete inputs.calculationSnapshot;
  }
}
function stringList(value, key, path) {
  const items = arrayField(value, key, path, 1e4);
  if (items) items.forEach((item, index) => {
    if (typeof item !== "string" || item.length > 5e3) fail(`${path}.${key}[${index}]`, "se esperaba texto breve");
  });
}
function validateQuoteLine(line, path) {
  record(line, path);
  allowedKeys(line, ALLOWED_LINE, path);
  if ("id" in line) stringField(line, "id", path, 200);
  stringField(line, "description", path, 1e3, true);
  stringField(line, "unit", path, 200, true);
  numberField(line, "quantity", path, { min: 0, max: 1e12, required: true });
  numberField(line, "unitPriceCents", path, { min: 0, max: 1e12, required: true });
  numberField(line, "lineCents", path, { min: 0, max: 1e15, required: true });
  currencyField(line, "currency", path);
}
function validateQuoteTotals(totals, path, versionCurrency) {
  record(totals, path);
  allowedKeys(totals, ALLOWED_TOTALS, path);
  currencyField(totals, "currency", path);
  if (!Array.isArray(totals.items) || totals.items.length > MAX_MATERIALS) fail(`${path}.items`, "se esperaba una lista de l\xEDneas comerciales");
  if (versionCurrency && totals.currency && versionCurrency.toUpperCase() !== totals.currency.toUpperCase()) fail(path, "moneda del snapshot inconsistente");
  totals.items.forEach((line, index) => {
    const linePath = `${path}.items[${index}]`;
    validateQuoteLine(line, linePath);
    if (line.currency && totals.currency && line.currency.toUpperCase() !== totals.currency.toUpperCase()) fail(linePath, "moneda del \xEDtem distinta al presupuesto");
  });
  for (const key of ["materialsCents", "laborCents", "additionalCents", "subtotalCents", "discountCents", "marginCents", "taxCents", "totalCents"]) numberField(totals, key, path, { min: 0, max: 1e15, required: true });
  for (const key of ["discountPercent", "marginPercent", "taxPercent"]) numberField(totals, key, path, { min: 0, max: key === "marginPercent" ? 1e3 : 100, required: true });
}
function validateCalculationSnapshot(snapshot, path) {
  if (snapshot == null) return;
  record(snapshot, path);
  allowedKeys(snapshot, ALLOWED_CALC, path);
  stringField(snapshot, "engineVersion", path, 80, true);
  stringField(snapshot, "status", path, 30, true);
  if (!["INCOMPLETO", "NO CONFORME", "ADVERTENCIA", "VALIDADO"].includes(snapshot.status)) fail(`${path}.status`, "estado de c\xE1lculo inv\xE1lido");
  for (const key of ["errors", "warnings", "missing", "formulas"]) stringList(snapshot, key, path);
  if (!Array.isArray(snapshot.checks) || snapshot.checks.length > 1e4) fail(`${path}.checks`, "se esperaba una lista de comprobaciones");
  snapshot.checks.forEach((check, index) => {
    const cp = `${path}.checks[${index}]`;
    record(check, cp);
    allowedKeys(check, ALLOWED_CHECK, cp);
    stringField(check, "id", cp, 80, true);
    stringField(check, "label", cp, 500, true);
    stringField(check, "detail", cp, 5e3, true);
    if (typeof check.passed !== "boolean") fail(`${cp}.passed`, "se esperaba un booleano");
  });
  if ("inputs" in snapshot) validateSafeTree(snapshot.inputs, `${path}.inputs`);
  for (const key of ["currentA", "apparentVA", "reactiveVar", "activeW", "correctionFactorTotal", "protectionCandidateA"]) numberField(snapshot, key, path, { min: 0, max: 1e15, nullable: true });
  if ("voltageDrop" in snapshot && snapshot.voltageDrop !== null) {
    const dp = `${path}.voltageDrop`;
    const drop = record(snapshot.voltageDrop, dp);
    allowedKeys(drop, ALLOWED_DROP, dp);
    for (const key of ["volts", "percent", "referenceVoltageV", "resistanceOhmPerKm", "reactanceOhmPerKm"]) numberField(drop, key, dp, { min: 0, max: 1e15, nullable: true });
    stringField(drop, "model", dp, 200, true);
  }
  if ("sectionCandidate" in snapshot && snapshot.sectionCandidate !== null) {
    const sp = `${path}.sectionCandidate`;
    const section = record(snapshot.sectionCandidate, sp);
    allowedKeys(section, ALLOWED_SECTION, sp);
    for (const key of ["sectionMm2", "baseIzA", "correctedIzA"]) numberField(section, key, sp, { min: Number.MIN_VALUE, max: 1e15, required: true });
  }
  if ("normativeProfile" in snapshot && snapshot.normativeProfile !== null) validateSafeTree(snapshot.normativeProfile, `${path}.normativeProfile`);
}
function validateSafeTree(value, path = "$", depth = 0, budget = { nodes: 0 }) {
  budget.nodes += 1;
  if (budget.nodes > 1e5 || depth > 16) fail(path, "estructura demasiado grande o anidada");
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "string") {
    if (value.length > 1e5) fail(path, "texto demasiado largo");
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Math.abs(value) > 1e15) fail(path, "n\xFAmero no finito o fuera de rango");
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 1e4) fail(path, "lista demasiado grande");
    value.forEach((item, index) => validateSafeTree(item, `${path}[${index}]`, depth + 1, budget));
    return;
  }
  const obj = record(value, path);
  if (Object.keys(obj).length > 128) fail(path, "demasiadas propiedades");
  for (const [key, child] of Object.entries(obj)) {
    if (FORBIDDEN_KEYS.has(key)) fail(`${path}.${key}`, "clave no permitida");
    validateSafeTree(child, `${path}.${key}`, depth + 1, budget);
  }
}
function validateProfile2(profile, path = "$.profile") {
  if (profile == null) return;
  record(profile, path);
  allowedKeys(profile, ALLOWED_PROFILE, path);
  for (const key of ["company", "contact", "email", "phone", "license"]) stringField(profile, key, path, key === "license" ? 80 : key === "email" ? 254 : 120);
  currencyField(profile, "currency", path);
}
function validateProject(project, index) {
  const path = `$.projects[${index}]`;
  record(project, path);
  allowedKeys(project, ALLOWED_PROJECT, path);
  stringField(project, "id", path, 200, true);
  stringField(project, "name", path, 120, true);
  stringField(project, "client", path, 120);
  stringField(project, "siteAddress", path, 200);
  stringField(project, "notes", path, 1500);
  stringField(project, "engineVersion", path, 80);
  dateField(project, "createdAt", path);
  dateField(project, "updatedAt", path);
  const circuits = arrayField(project, "circuits", path, MAX_CIRCUITS) || [];
  circuits.forEach((circuit, ci) => {
    const cp = `${path}.circuits[${ci}]`;
    record(circuit, cp);
    allowedKeys(circuit, ALLOWED_CIRCUIT, cp);
    stringField(circuit, "id", cp, 200, true);
    stringField(circuit, "name", cp, 100, true);
    stringField(circuit, "system", cp, 10, true);
    if (!["single", "three"].includes(circuit.system)) fail(`${cp}.system`, "sistema el\xE9ctrico inv\xE1lido");
    numberField(circuit, "activePowerW", cp, { min: 0.01, max: 1e12, required: true });
    numberField(circuit, "voltageV", cp, { min: 1, max: 1e12, required: true });
    for (const key of ["resistanceOhmPerKm", "reactanceOhmPerKm"]) numberField(circuit, key, cp, { min: 0, max: 1e9, nullable: true });
    numberField(circuit, "loadedConductors", cp, { min: 1, max: 30, required: true, integer: true });
    numberField(circuit, "voltageDropLimitPercent", cp, { min: Number.MIN_VALUE, max: 1e4, nullable: true });
    numberField(circuit, "lengthM", cp, { min: 0, max: 1e9, nullable: true });
    numberField(circuit, "efficiency", cp, { min: Number.MIN_VALUE, max: 1, nullable: true });
    numberField(circuit, "powerFactor", cp, { min: 0.01, max: 1, required: true });
    stringField(circuit, "conductorMaterial", cp, 20, true);
    if (!["copper", "aluminium"].includes(circuit.conductorMaterial)) fail(`${cp}.conductorMaterial`, "material de conductor inv\xE1lido");
    if ("calculationSnapshot" in circuit) validateCalculationSnapshot(circuit.calculationSnapshot, `${cp}.calculationSnapshot`);
    for (const key of ["correctionFactors", "protectionRatingsA"]) {
      const list = arrayField(circuit, key, cp, 1e3) || [];
      list.forEach((n, ni) => {
        if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || key === "correctionFactors" && n > 1) fail(`${cp}.${key}[${ni}]`, "valor de lista inv\xE1lido");
      });
    }
    const table = arrayField(circuit, "ampacityTable", cp, 1e3) || [];
    table.forEach((row, ri) => {
      const rp = `${cp}.ampacityTable[${ri}]`;
      record(row, rp);
      allowedKeys(row, /* @__PURE__ */ new Set(["sectionMm2", "ampacityA"]), rp);
      numberField(row, "sectionMm2", rp, { min: Number.MIN_VALUE });
      numberField(row, "ampacityA", rp, { min: Number.MIN_VALUE });
    });
  });
  const materials = arrayField(project, "materials", path, MAX_MATERIALS) || [];
  const quoteCurrency = project.quote?.currency ? String(project.quote.currency).toUpperCase() : null;
  let materialCurrency = null;
  materials.forEach((material, mi) => {
    const mp = `${path}.materials[${mi}]`;
    record(material, mp);
    allowedKeys(material, ALLOWED_MATERIAL, mp);
    stringField(material, "id", mp, 200, true);
    stringField(material, "description", mp, 1e3, true);
    for (const key of ["code", "category", "unit", "brand", "supplier", "quantitySource", "adjustmentReason", "quantityAdjustmentReason"]) stringField(material, key, mp, key === "adjustmentReason" || key === "quantityAdjustmentReason" ? 500 : 200);
    numberField(material, "quantity", mp, { min: 0 });
    numberField(material, "unitPriceCents", mp, { min: 0, max: 1e12 });
    currencyField(material, "currency", mp);
    dateField(material, "updatedAt", mp);
    if (material.currency) {
      const currentCurrency = String(material.currency).toUpperCase();
      if (quoteCurrency && currentCurrency !== quoteCurrency || materialCurrency && currentCurrency !== materialCurrency) fail(mp, "mezcla monedas incompatibles");
      materialCurrency = currentCurrency;
    }
  });
  if ("quote" in project && project.quote != null) {
    const quote = record(project.quote, `${path}.quote`);
    allowedKeys(quote, ALLOWED_QUOTE, `${path}.quote`);
    currencyField(quote, "currency", `${path}.quote`);
    for (const key of ["laborCents", "additionalCents"]) numberField(quote, key, `${path}.quote`, { min: 0, max: 1e12 });
    numberField(quote, "discountPercent", `${path}.quote`, { min: 0, max: 100 });
    numberField(quote, "taxPercent", `${path}.quote`, { min: 0, max: 100 });
    numberField(quote, "marginPercent", `${path}.quote`, { min: 0, max: 1e3 });
    for (const key of ["terms", "validity", "notes"]) stringField(quote, key, `${path}.quote`, 5e3);
    const versions = arrayField(quote, "versions", `${path}.quote`, 2e3) || [];
    versions.forEach((version, vi) => {
      const vp = `${path}.quote.versions[${vi}]`;
      record(version, vp);
      allowedKeys(version, ALLOWED_VERSION, vp);
      stringField(version, "id", vp, 200, true);
      dateField(version, "issuedAt", vp);
      currencyField(version, "currency", vp);
      for (const key of ["terms", "validity", "notes"]) stringField(version, key, vp, 5e3);
      for (const key of ["lines", "items"]) {
        const rows = arrayField(version, key, vp, MAX_MATERIALS) || [];
        rows.forEach((row, ri) => validateQuoteLine(row, `${vp}.${key}[${ri}]`));
      }
      if ("totals" in version) validateQuoteTotals(version.totals, `${vp}.totals`, version.currency);
      if ("project" in version) {
        const snapshot = record(version.project, `${vp}.project`);
        allowedKeys(snapshot, /* @__PURE__ */ new Set(["name", "client", "siteAddress"]), `${vp}.project`);
        for (const key of ["name", "client", "siteAddress"]) stringField(snapshot, key, `${vp}.project`, 200);
      }
      if ("profile" in version) validateProfile2(version.profile, `${vp}.profile`);
    });
  }
  const history = arrayField(project, "history", path, MAX_HISTORY) || [];
  history.forEach((item, hi) => {
    const hp = `${path}.history[${hi}]`;
    record(item, hp);
    allowedKeys(item, /* @__PURE__ */ new Set(["id", "action", "message", "at"]), hp);
    stringField(item, "id", hp, 200, true);
    stringField(item, "action", hp, 80, true);
    stringField(item, "message", hp, 1e3);
    dateField(item, "at", hp);
  });
  if ("normativeProfileSnapshot" in project && project.normativeProfileSnapshot != null) validateSafeTree(project.normativeProfileSnapshot, `${path}.normativeProfileSnapshot`);
}
function validateImportPayload(payload) {
  record(payload, "$");
  if (Array.isArray(payload.projects)) payload.projects.forEach(trimLegacyNestedCalculationSnapshots);
  validateSafeTree(payload);
  allowedKeys(payload, ALLOWED_ROOT, "$");
  if (payload.schema !== "electropro-export/v1") fail("$.schema", "versi\xF3n de exportaci\xF3n no reconocida");
  if (!Array.isArray(payload.projects) || payload.projects.length > MAX_PROJECTS) fail("$.projects", `se esperaba una lista de hasta ${MAX_PROJECTS} proyectos`);
  dateField(payload, "exportedAt", "$");
  validateProfile2(payload.profile);
  payload.projects.forEach(validateProject);
  return payload;
}

// app-src/src/data/schema.js
var SCHEMA_VERSION = 3;
var MAX_IMPORT_BYTES2 = 10 * 1024 * 1024;
var BAD = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var LIMITS = { projects: 200, circuits: 500, elements: 5e3, routes: 2e3, rooms: 500, points: 2e3, history: 500, materials: 5e3, quotes: 1e3, str: 2e4, settings: 1e3, nodes: 15e4, depth: 24 };
var SETTING_KEYS = /* @__PURE__ */ new Set(["profile", "manual", "lists", "prof"]);
var ID_RE = /^[A-Za-z0-9_.:-]{1,128}$/;
var isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x) && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
var text = (x, max = LIMITS.str, required = false) => typeof x === "string" && x.length <= max && (!required || !!x.trim());
var finite = (x) => typeof x === "number" && Number.isFinite(x);
function byteSize(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}
function scanTree(value, path, errors, state = { nodes: 0, seen: /* @__PURE__ */ new WeakSet() }, depth = 0) {
  state.nodes++;
  if (state.nodes > LIMITS.nodes || depth > LIMITS.depth) {
    errors.push(`${path}: \xE1rbol demasiado grande o profundo`);
    return;
  }
  if (value === null || typeof value === "boolean" || typeof value === "undefined") return;
  if (typeof value === "string") {
    if (value.length > 3e5) errors.push(`${path}: texto demasiado largo`);
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Math.abs(value) > 1e15) errors.push(`${path}: n\xFAmero no finito o fuera de rango`);
    return;
  }
  if (typeof value !== "object") {
    errors.push(`${path}: tipo no serializable`);
    return;
  }
  if (state.seen.has(value)) {
    errors.push(`${path}: referencia c\xEDclica`);
    return;
  }
  state.seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > 1e4) errors.push(`${path}: lista demasiado grande`);
    value.slice(0, 1e4).forEach((v2, i) => scanTree(v2, `${path}[${i}]`, errors, state, depth + 1));
    state.seen.delete(value);
    return;
  }
  if (!isObj(value)) {
    errors.push(`${path}: se esperaba objeto plano`);
    return;
  }
  const keys = Object.keys(value);
  if (keys.length > 256) errors.push(`${path}: demasiadas propiedades`);
  for (const k of keys.slice(0, 256)) {
    if (BAD.has(k)) errors.push(`${path}.${k}: clave prohibida`);
    scanTree(value[k], `${path}.${k}`, errors, state, depth + 1);
  }
  state.seen.delete(value);
}
var LEGACY_CURRENCIES = /* @__PURE__ */ new Set(["ARS", "USD", "EUR", "CLP", "UYU"]);
var legacyText = (x, max = 200) => typeof x === "string" ? x.slice(0, max) : "";
var legacyCents = (x, fallback = 0) => typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x) : fallback;
function legacyCurrency(x) {
  const c = typeof x === "string" ? x.toUpperCase() : "";
  return LEGACY_CURRENCIES.has(c) ? c : "ARS";
}
function legacyRubro(x) {
  const s2 = typeof x === "string" ? x.toLocaleLowerCase("es-AR") : "";
  if (s2.includes("cable") || s2.includes("conductor")) return "Cableado";
  if (s2.includes("canal") || s2.includes("ca\xF1o") || s2.includes("tuber")) return "Canalizaci\xF3n";
  if (s2.includes("protecc") || s2.includes("disyunt") || s2.includes("interrupt")) return "Protecciones";
  if (s2.includes("tabler")) return "Tableros";
  if (s2.includes("caja")) return "Cajas y accesorios";
  if (s2.includes("mano") || s2.includes("labor")) return "Mano de obra";
  return "Adicionales";
}
function isLegacyProfessionalProfile(value) {
  return isObj(value) && !Object.hasOwn(value, "id") && !Array.isArray(value.rules) && ["company", "contact", "email", "phone", "license", "currency"].some((k) => Object.hasOwn(value, k));
}
function mapLegacyProfessionalProfile(value) {
  if (!isObj(value)) return {};
  const company = legacyText(value.company, 120), contact = legacyText(value.contact, 120);
  const currency = legacyCurrency(value.currency);
  return { name: contact || company, company, license: legacyText(value.license, 80), phone: legacyText(value.phone, 120), email: legacyText(value.email, 254), currency };
}
function migrateLegacyQuote(version, index, fallbackCurrency, profile, defaultTerms, defaultValidity) {
  if (!isObj(version)) return null;
  const t = isObj(version.totals) ? version.totals : {};
  const currency = legacyCurrency(version.currency || t.currency || fallbackCurrency);
  const rows = Array.isArray(t.items) ? t.items : Array.isArray(version.items) ? version.items : Array.isArray(version.lines) ? version.lines : [];
  const lines = rows.filter(isObj).map((line, i) => {
    const quantity = typeof line.quantity === "number" && Number.isFinite(line.quantity) && line.quantity >= 0 ? line.quantity : 0;
    const unitPriceCents = legacyCents(line.unitPriceCents);
    return { id: legacyText(line.id, 200) || `legacy-${index + 1}-${i + 1}`, sku: null, code: legacyText(line.id, 80), description: legacyText(line.description, 1e3) || "\xCDtem hist\xF3rico", unit: legacyText(line.unit, 200) || "u", quantity, unitPriceCents, totalCents: legacyCents(line.lineCents ?? line.totalCents, Math.round(unitPriceCents * quantity)), currency, rubro: "Adicionales", origin: "Hist\xF3rico migrado" };
  });
  const sum = lines.reduce((a, l) => a + l.totalCents, 0);
  const subtotalCents = legacyCents(t.subtotalCents, sum), discountCents = legacyCents(t.discountCents), marginCents = legacyCents(t.marginCents), extraCents = legacyCents(t.additionalCents), taxCents = legacyCents(t.taxCents);
  const totalCents = legacyCents(t.totalCents, Math.max(0, subtotalCents - discountCents + marginCents + extraCents + taxCents));
  const validityRaw = legacyText(version.validity, 80) || legacyText(defaultValidity, 80);
  const parsedValidity = Number.parseInt(validityRaw.match(/\d{1,3}/)?.[0] || "", 10);
  const conditions = [legacyText(version.terms, 5e3) || legacyText(defaultTerms, 5e3), legacyText(version.notes, 5e3)].filter(Boolean).join("\n\n");
  const legacyProject = isObj(version.project) ? { name: legacyText(version.project.name, 200), client: legacyText(version.project.client, 200), siteAddress: legacyText(version.project.siteAddress, 200) } : void 0;
  return { version: index + 1, legacyId: legacyText(version.id, 200), issuedAt: legacyText(version.issuedAt, 40), priceListId: "legacy-import", priceDate: legacyText(version.issuedAt, 40), quote: { currency, lines, subtotalCents, discountCents, marginCents, extraCents, taxCents, totalCents, materialsCents: legacyCents(t.materialsCents), laborCents: legacyCents(t.laborCents), discountPercent: legacyCents(t.discountPercent), marginPercent: legacyCents(t.marginPercent), taxPercent: legacyCents(t.taxPercent) }, rubros: lines.length ? [{ name: "Adicionales", lines, subtotalCents: sum }] : [], missing: [], conditions, validityDays: Number.isInteger(parsedValidity) && parsedValidity > 0 ? parsedValidity : Number(defaultValidity) > 0 ? Number(defaultValidity) : 15, professional: mapLegacyProfessionalProfile(version.profile || profile), project: legacyProject, legacyProjectSnapshot: legacyProject };
}
function migrateLegacyProject(q) {
  const oldMaterials = Array.isArray(q.materials) ? q.materials : [];
  const oldQuote = isObj(q.quote) ? q.quote : {};
  const oldCurrency = legacyCurrency(q.currency ?? oldQuote.currency ?? oldMaterials.find((m) => isObj(m) && m.currency)?.currency);
  if (q.currency === void 0 || q.currency === null) q.currency = oldCurrency;
  if (q.zone === void 0 || q.zone === null) q.zone = "CABA";
  if (q.wastePercent === void 0 || q.wastePercent === null) q.wastePercent = 10;
  if (q.complexity === void 0 || q.complexity === null) q.complexity = "mamposteria";
  if (q.discount === void 0 || q.discount === null) q.discount = 0;
  if (q.margin === void 0 || q.margin === null) q.margin = Number.isFinite(oldQuote.marginPercent) ? oldQuote.marginPercent : 0;
  if (q.tax === void 0 || q.tax === null) q.tax = Number.isFinite(oldQuote.taxPercent) ? oldQuote.taxPercent : 0;
  if (q.extra === void 0 || q.extra === null) q.extra = legacyCents(oldQuote.additionalCents) / 100;
  if (q.quotes === void 0) q.quotes = (Array.isArray(oldQuote.versions) ? oldQuote.versions : []).map((v2, i) => migrateLegacyQuote(v2, i, oldCurrency, null, oldQuote.terms, oldQuote.validity)).filter(Boolean);
  if (Object.keys(oldQuote).length) q.legacyQuoteSettings = { currency: oldCurrency, laborCents: legacyCents(oldQuote.laborCents), additionalCents: legacyCents(oldQuote.additionalCents), discountPercent: legacyCents(oldQuote.discountPercent), taxPercent: legacyCents(oldQuote.taxPercent), marginPercent: legacyCents(oldQuote.marginPercent), terms: legacyText(oldQuote.terms, 5e3), validity: legacyText(oldQuote.validity, 80), notes: legacyText(oldQuote.notes, 5e3) };
  delete q.quote;
  if (Array.isArray(q.materials)) q.materials = { lines: [], manual: oldMaterials.filter(isObj).map((m, i) => ({ id: legacyText(m.id, 128) || `legacy-material-${i + 1}`, sku: legacyText(m.code, 80) || null, description: legacyText(m.description, 1e3) || "Material hist\xF3rico", unit: legacyText(m.unit, 80) || "u", quantity: typeof m.quantity === "number" && Number.isFinite(m.quantity) && m.quantity >= 0 ? m.quantity : 0, price: legacyCents(m.unitPriceCents) / 100, rubro: legacyRubro(m.category || m.description), source: "hist\xF3rico migrado" })), rules: JSON.parse(JSON.stringify(DEFAULT_RULES)), planHash: null };
  if (Array.isArray(q.circuits)) q.circuits = q.circuits.map((c) => isObj(c) ? { ...c, material: c.material || (c.conductorMaterial === "aluminium" ? "Al" : c.conductorMaterial === "copper" ? "Cu" : "Cu"), R: c.R ?? c.resistanceOhmPerKm ?? "", X: c.X ?? c.reactanceOhmPerKm ?? "", dropLimit: c.dropLimit ?? c.voltageDropLimitPercent ?? "", protections: c.protections || (Array.isArray(c.protectionRatingsA) ? c.protectionRatingsA.join(",") : "") } : c);
  if (Array.isArray(q.history)) q.history = q.history.map((h, i) => isObj(h) ? { ...h, id: legacyText(h.id, 128) || `legacy-event-${i + 1}`, text: legacyText(h.text, 1e3) || [legacyText(h.action, 80), legacyText(h.message, 1e3)].filter(Boolean).join(": "), at: legacyText(h.at, 40) } : h);
}
function migrateProject(p) {
  if (!isObj(p)) throw new TypeError("Proyecto legacy inv\xE1lido");
  const q = JSON.parse(JSON.stringify(p));
  if (q.schemaVersion === 3 && q.plan?.v === 3) return q;
  if (q.schemaVersion !== void 0 && ![1, 2].includes(q.schemaVersion)) throw new TypeError("Versi\xF3n de proyecto no admitida");
  if (!Number.isInteger(q.schemaVersion) && (Array.isArray(q.materials) || isObj(q.quote))) migrateLegacyProject(q);
  const old = q.plan && !q.plan.v ? q.plan : null;
  q.plan = createPlan();
  if (old) {
    q.legacyPlan = old;
    if (old.scale > 0) {
      const map = { ilum: "ilum", tc10: "tc10", tc20: "tc20", dedicada: "tc20", tablero: "tablero" };
      for (const s2 of old.symbols || []) if (map[s2.type] && Number.isFinite(s2.x) && Number.isFinite(s2.y)) q.plan.elements.push({ id: `e${++q.plan.seq}`, type: map[s2.type], x: Math.round(s2.x * old.scale * 100) / 100, y: Math.round(s2.y * old.scale * 100) / 100, circuitId: null });
    }
  }
  if (q.materials === void 0 || q.materials === null) q.materials = { lines: [], manual: [], rules: JSON.parse(JSON.stringify(DEFAULT_RULES)), planHash: null };
  if (isObj(q.materials)) {
    if (q.materials.lines === void 0) q.materials.lines = [];
    if (q.materials.manual === void 0) q.materials.manual = [];
    if (q.materials.rules === void 0) q.materials.rules = JSON.parse(JSON.stringify(DEFAULT_RULES));
    if (q.materials.planHash === void 0) q.materials.planHash = null;
  }
  if (q.quotes === void 0) q.quotes = [];
  if (q.history === void 0 || q.history === null) q.history = [];
  if (q.conditions === void 0 || q.conditions === null) q.conditions = "";
  if (q.validityDays === void 0 || q.validityDays === null) q.validityDays = 15;
  if (q.boards === void 0 || q.boards === null) q.boards = {};
  if (q.points === void 0 || q.points === null) q.points = {};
  if (q.upperFloors === void 0 || q.upperFloors === null) q.upperFloors = [];
  if (q.network === void 0 || q.network === null) q.network = {};
  if (Array.isArray(q.circuits)) q.circuits = q.circuits.map((c) => isObj(c) ? { ...c, poles: c.poles ?? (c.system === "three" ? 3 : 1), curve: c.curve ?? "C" } : c);
  q.schemaVersion = 3;
  return q;
}
function checkPlan(pl, label, errors, circuitIds) {
  if (!isObj(pl) || !Array.isArray(pl.rooms) || !Array.isArray(pl.elements) || !Array.isArray(pl.routes)) {
    errors.push(`plano inv\xE1lido (${label})`);
    return;
  }
  if (pl.elements.length > LIMITS.elements || pl.routes.length > LIMITS.routes || pl.rooms.length > LIMITS.rooms) errors.push(`plano excede l\xEDmites (${label})`);
  for (const el of pl.elements) {
    if (!isObj(el) || !ID_RE.test(el.id || "") || !ELEMENT_TYPES[el.type] || !finite(el.x) || !finite(el.y) || Math.abs(el.x) > 1e6 || Math.abs(el.y) > 1e6 || !(el.circuitId == null || typeof el.circuitId === "string")) {
      errors.push(`elemento inv\xE1lido (${label})`);
      continue;
    }
    if (el.circuitId && !circuitIds.has(el.circuitId)) errors.push(`elemento ${el.id} referencia un circuito inexistente (${label})`);
    if (el.toFloor !== void 0 && (!text(el.toFloor, 128) || !ID_RE.test(el.toFloor))) errors.push(`elemento ${el.id} tiene destino de planta inv\xE1lido (${label})`);
  }
  for (const r of pl.routes) {
    if (!isObj(r) || !ID_RE.test(r.id || "") || !Array.isArray(r.points) || r.points.length < 2 || r.points.length > LIMITS.points || !(r.circuitId == null || typeof r.circuitId === "string")) {
      errors.push(`recorrido inv\xE1lido (${label})`);
      continue;
    }
    if (r.circuitId && !circuitIds.has(r.circuitId)) errors.push(`recorrido ${r.id} referencia un circuito inexistente (${label})`);
    if (!CONDUITS.includes(r.conduit) || !Object.hasOwn(ROUTE_LEVELS, r.level)) errors.push(`recorrido ${r.id} tiene canalizaci\xF3n o nivel inv\xE1lido (${label})`);
    if (r.points.some((q) => !isObj(q) || !finite(q.x) || !finite(q.y) || Math.abs(q.x) > 1e6 || Math.abs(q.y) > 1e6)) errors.push(`recorrido ${r.id} tiene coordenadas inv\xE1lidas (${label})`);
  }
  for (const r of pl.rooms) if (!isObj(r) || !ID_RE.test(r.id || "") || !text(r.name, 120) || ![r.x, r.y, r.w, r.h].every(finite) || r.w < 0.3 || r.h < 0.3 || r.w > 200 || r.h > 200 || Math.abs(r.x) > 1e6 || Math.abs(r.y) > 1e6) errors.push(`ambiente inv\xE1lido (${label})`);
}
function checkMaterialLine(line, errors, label) {
  if (!isObj(line) || !text(line.key, 128, true) || !text(line.sku, 128, true) || !text(line.description, 1e3, true) || !text(line.unit, 80, true) || !text(line.rubro, 120, true) || !finite(line.calcQty) || line.calcQty < 0 || !finite(line.wastePercent) || line.wastePercent < 0 || !Array.isArray(line.refs) || line.refs.length > LIMITS.points || !(line.override === null || line.override === void 0 || finite(line.override) && line.override >= 0)) {
    errors.push(`l\xEDnea de c\xF3mputo inv\xE1lida (${label})`);
    return;
  }
  for (const ref of line.refs) if (!isObj(ref) || !text(ref.basis, 1e3) || !finite(ref.qty) || ref.qty < 0 || ref.circuitId !== void 0 && ref.circuitId !== null && !text(ref.circuitId, 128)) {
    errors.push(`referencia de c\xF3mputo inv\xE1lida (${label})`);
    break;
  }
  if (line.suggestedQty !== void 0 && (!finite(line.suggestedQty) || line.suggestedQty < 0)) errors.push(`cantidad sugerida inv\xE1lida (${label})`);
}
function checkMaterials(value, errors) {
  if (!isObj(value)) {
    errors.push("materiales inv\xE1lidos");
    return;
  }
  if (!Array.isArray(value.lines) || value.lines.length > LIMITS.materials) errors.push("l\xEDneas de c\xF3mputo inv\xE1lidas");
  else value.lines.forEach((line, i) => checkMaterialLine(line, errors, `l\xEDnea ${i + 1}`));
  if (!Array.isArray(value.manual) || value.manual.length > LIMITS.materials) errors.push("l\xEDneas manuales inv\xE1lidas");
  else for (const line of value.manual) if (!isObj(line) || !ID_RE.test(line.id || "") || !text(line.description, 1e3, true) || !text(line.unit, 80, true) || !finite(line.quantity) || line.quantity < 0 || !finite(line.price) || line.price < 0 || line.rubro !== void 0 && !text(line.rubro, 120) || line.sku !== void 0 && line.sku !== null && !text(line.sku, 128)) errors.push("l\xEDnea manual inv\xE1lida");
  if (!isObj(value.rules) || !isObj(value.rules.heights)) errors.push("reglas de c\xF3mputo inv\xE1lidas");
  if (value.planHash !== void 0 && value.planHash !== null && !text(value.planHash, 512)) errors.push("huella del c\xF3mputo inv\xE1lida");
  for (const key of ["pending", "issues", "dropped"]) if (value[key] !== void 0 && (!Array.isArray(value[key]) || value[key].length > LIMITS.materials)) errors.push(`lista de c\xF3mputo ${key} inv\xE1lida`);
  for (const key of ["pending", "issues"]) if (Array.isArray(value[key]) && value[key].some((x) => !isObj(x) || !text(x.text, 1e3))) errors.push(`mensajes de c\xF3mputo ${key} inv\xE1lidos`);
  if (Array.isArray(value.dropped) && value.dropped.some((x) => !isObj(x))) errors.push("ajustes de c\xF3mputo hu\xE9rfanos inv\xE1lidos");
}
function checkQuoteRows(rows, currency, errors, label) {
  if (!Array.isArray(rows) || rows.length > LIMITS.materials) {
    errors.push(`l\xEDneas de presupuesto inv\xE1lidas (${label})`);
    return;
  }
  for (const row of rows) if (!isObj(row) || !text(row.description, 1e3, true) || !text(row.unit, 80, true) || !finite(row.quantity) || row.quantity < 0 || !finite(row.unitPriceCents) || row.unitPriceCents < 0 || !finite(row.totalCents) || row.totalCents < 0 || row.currency !== void 0 && row.currency !== currency) errors.push(`rengl\xF3n de presupuesto inv\xE1lido (${label})`);
}
function checkQuoteSnapshots(quotes, errors) {
  if (!Array.isArray(quotes) || quotes.length > LIMITS.quotes) {
    errors.push("versiones de presupuesto inv\xE1lidas");
    return;
  }
  for (const q of quotes) {
    if (!isObj(q) || !isObj(q.quote) || !LEGACY_CURRENCIES.has(q.quote.currency)) {
      errors.push("snapshot de presupuesto inv\xE1lido");
      continue;
    }
    checkQuoteRows(q.quote.lines, q.quote.currency, errors, "detalle");
    for (const key of ["subtotalCents", "discountCents", "marginCents", "extraCents", "taxCents", "totalCents"]) if (q.quote[key] !== void 0 && (!finite(q.quote[key]) || q.quote[key] < 0)) errors.push(`total de presupuesto inv\xE1lido: ${key}`);
    if (q.rubros !== void 0) {
      if (!Array.isArray(q.rubros)) errors.push("rubros de presupuesto inv\xE1lidos");
      else for (const rubro of q.rubros) {
        if (!isObj(rubro) || !text(rubro.name, 120, true) || !finite(rubro.subtotalCents)) errors.push("rubro de presupuesto inv\xE1lido");
        else checkQuoteRows(rubro.lines, q.quote.currency, errors, "rubro");
      }
    }
    if (q.missing !== void 0 && (!Array.isArray(q.missing) || q.missing.some((x) => !text(x, 128)))) errors.push("faltantes de presupuesto inv\xE1lidos");
    if (q.professional !== void 0 && !isObj(q.professional)) errors.push("perfil profesional del snapshot inv\xE1lido");
    if (q.project !== void 0 && (!isObj(q.project) || [["name", 200], ["client", 200], ["siteAddress", 300], ["zone", 80]].some(([key, max]) => q.project[key] !== void 0 && !text(q.project[key], max)))) errors.push("proyecto del snapshot inv\xE1lido");
    if (q.issuedAt !== void 0 && !text(q.issuedAt, 40)) errors.push("fecha de snapshot inv\xE1lida");
  }
}
function validateProject2(p) {
  const e = [];
  if (!isObj(p)) return ["Proyecto inv\xE1lido"];
  scanTree(p, "proyecto", e);
  if (!text(p.id, 128, true) || !ID_RE.test(p.id) || BAD.has(p.id)) e.push("id inv\xE1lido");
  if (!text(p.name, 200, true)) e.push("nombre inv\xE1lido");
  if (p.schemaVersion !== SCHEMA_VERSION) e.push("versi\xF3n de proyecto no admitida");
  for (const [key, max] of [["client", 200], ["siteAddress", 300], ["zone", 80], ["complexity", 80], ["conditions", 5e3]]) if (p[key] !== void 0 && p[key] !== null && !text(p[key], max)) e.push(`campo de proyecto inv\xE1lido: ${key}`);
  for (const key of ["wastePercent", "discount", "margin", "tax", "extra"]) if (p[key] !== void 0 && (!finite(p[key]) || p[key] < 0 || p[key] > 1e12)) e.push(`valor de presupuesto inv\xE1lido: ${key}`);
  if (p.validityDays !== void 0 && (!Number.isInteger(p.validityDays) || p.validityDays < 1 || p.validityDays > 3650)) e.push("vigencia de presupuesto inv\xE1lida");
  if (!Array.isArray(p.circuits) || p.circuits.length > LIMITS.circuits) e.push("circuitos inv\xE1lidos");
  const circuits = Array.isArray(p.circuits) ? p.circuits : [];
  const circuitIds = /* @__PURE__ */ new Set();
  for (const c of circuits) {
    if (!isObj(c) || !ID_RE.test(c.id || "") || BAD.has(c.id) || !text(c.name, 120, true) || !["single", "three"].includes(c.system)) {
      e.push("circuito inv\xE1lido");
      continue;
    }
    if (circuitIds.has(c.id)) e.push(`id de circuito duplicado: ${c.id}`);
    circuitIds.add(c.id);
  }
  if (p.currency !== void 0 && !LEGACY_CURRENCIES.has(p.currency)) e.push("moneda de proyecto inv\xE1lida");
  checkMaterials(p.materials, e);
  checkQuoteSnapshots(p.quotes, e);
  if (p.history !== void 0) {
    if (!Array.isArray(p.history) || p.history.length > LIMITS.history) e.push("historial inv\xE1lido");
    else for (const h of p.history) if (!isObj(h) || !text(h.at, 40) || !text(h.text, 1e3)) e.push("evento de historial inv\xE1lido");
  }
  if (p.boards !== void 0 && !isObj(p.boards)) e.push("tableros inv\xE1lidos");
  if (p.points !== void 0 && !isObj(p.points)) e.push("puntos de proyecto inv\xE1lidos");
  checkPlan(p.plan, "planta baja", e, circuitIds);
  if (p.upperFloors !== void 0) {
    if (!Array.isArray(p.upperFloors) || p.upperFloors.length > 20) e.push("plantas superiores inv\xE1lidas");
    else for (const f2 of p.upperFloors) {
      if (!isObj(f2) || !ID_RE.test(f2.id || "") || BAD.has(f2.id) || !text(f2.name, 120, true) || !finite(f2.elevationM) || f2.elevationM < 0 || !finite(f2.heightM) || f2.heightM <= 0 || f2.heightM > 100) e.push("planta inv\xE1lida");
      else checkPlan(f2.plan, f2.name, e, circuitIds);
    }
  }
  if (p.network !== void 0) {
    const n = p.network;
    if (!isObj(n) || [n.IkMaxKA, n.IkMinKA, n.upstream?.In].some((x) => x !== void 0 && x !== "" && (!Number.isFinite(Number(x)) || Number(x) < 0))) e.push("datos de red inv\xE1lidos");
  }
  for (const k of Object.keys(p.boards || {})) if (BAD.has(k)) e.push("clave prohibida en tableros");
  try {
    if (byteSize(p) > MAX_IMPORT_BYTES2) e.push("proyecto supera el l\xEDmite de 10 MiB");
  } catch {
    e.push("proyecto no serializable");
  }
  return [...new Set(e)];
}
function validateSetting(key, value) {
  const e = [];
  if (typeof key !== "string" || !SETTING_KEYS.has(key) || BAD.has(key)) return ["ajuste no admitido"];
  if (key === "profile" && value !== null) {
    const check = validateProfile(value);
    if (!check.ok) e.push(...check.errors.map((x) => `perfil: ${x}`));
  } else if (key === "manual" && (!text(value, 5e3) || typeof value !== "string")) e.push("tabla manual inv\xE1lida");
  else if (key === "lists" && !isObj(value)) e.push("cat\xE1logos inv\xE1lidos");
  else if (key === "prof" && !isObj(value)) e.push("perfil profesional inv\xE1lido");
  if (value !== null && value !== void 0) scanTree(value, `settings.${key}`, e);
  if (key === "prof" && value?.logo !== void 0 && !isSafeLogo(value.logo)) e.push("logo no permitido");
  try {
    if (value !== null && byteSize(value) > MAX_IMPORT_BYTES2) e.push(`ajuste ${key} supera el l\xEDmite de 10 MiB`);
  } catch {
    e.push(`ajuste ${key} no serializable`);
  }
  return [...new Set(e)];
}
function validateExport(data) {
  const e = [];
  if (!isObj(data)) return ["Archivo inv\xE1lido"];
  const allowed = /* @__PURE__ */ new Set(["app", "schemaVersion", "exportedAt", "projects", "settings"]);
  for (const k of Object.keys(data)) if (!allowed.has(k) || BAD.has(k)) e.push(`campo ra\xEDz no admitido: ${k}`);
  scanTree(data, "respaldo", e);
  if (data.app !== "electropro") e.push("No es un respaldo de ElectroPro");
  if (data.schemaVersion !== void 0 && data.schemaVersion !== SCHEMA_VERSION) e.push("Versi\xF3n de esquema no admitida");
  if (data.exportedAt !== void 0 && (!text(data.exportedAt, 40) || !Number.isFinite(Date.parse(data.exportedAt)))) e.push("fecha de exportaci\xF3n inv\xE1lida");
  if (!Array.isArray(data.projects) || data.projects.length > LIMITS.projects) e.push("lista de proyectos inv\xE1lida");
  else {
    const ids = /* @__PURE__ */ new Set();
    for (const p of data.projects) {
      try {
        const migrated = migrateProject(p);
        if (ids.has(migrated.id)) e.push(`ID de proyecto duplicado: ${migrated.id}`);
        ids.add(migrated.id);
        e.push(...validateProject2(migrated).map((x) => `${p?.name || "?"}: ${x}`));
      } catch {
        e.push(`proyecto inv\xE1lido: ${p?.name || "sin nombre"}`);
      }
    }
  }
  if (data.settings !== void 0) {
    if (!Array.isArray(data.settings) || data.settings.length > LIMITS.settings) e.push("lista de ajustes inv\xE1lida");
    else {
      const keys = /* @__PURE__ */ new Set();
      for (const s2 of data.settings) {
        if (!isObj(s2) || typeof s2.key !== "string") {
          e.push("ajuste inv\xE1lido");
          continue;
        }
        if (keys.has(s2.key)) e.push(`ajuste duplicado: ${s2.key}`);
        keys.add(s2.key);
        e.push(...validateSetting(s2.key, s2.value));
      }
    }
  }
  try {
    if (byteSize(data) > MAX_IMPORT_BYTES2) e.push("respaldo supera el l\xEDmite de 10 MiB");
  } catch {
    e.push("respaldo no serializable");
  }
  return [...new Set(e)];
}
function normalizeImportPayload(data) {
  if (isObj(data) && data.schema === "electropro-export/v1") {
    validateImportPayload(data);
    const profile = mapLegacyProfessionalProfile(data.profile);
    const migrated = { app: "electropro", schemaVersion: SCHEMA_VERSION, exportedAt: data.exportedAt, projects: data.projects.map(migrateProject), settings: Object.keys(profile).length ? [{ key: "prof", value: profile }] : [] };
    const errors2 = validateExport(migrated);
    if (errors2.length) throw new TypeError(`Respaldo heredado rechazado: ${errors2[0]}`);
    return migrated;
  }
  const errors = validateExport(data);
  if (errors.length) throw new TypeError(`Respaldo rechazado: ${errors[0]}`);
  return data;
}
var LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
var isSafeLogo = (s2) => typeof s2 === "string" && s2.length <= 3e5 && LOGO_RE.test(s2);

// app-src/src/core/reports.js
var STANDALONE_CSS = "@page{size:A4;margin:1.8cm}body{font-family:system-ui,sans-serif;font-size:12px;color:#111}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#eee}.r{text-align:right}h1{margin:0}small{color:#555}.report-logo{max-height:60px;float:right}";
var STANDALONE_CSS_HASH = "sha256-zt4thpL03h8Jik/c5qd9R4KFE8vE2hugALKv/+sXML8=";
function trustedOrigin(value) {
  if (typeof value !== "string" || !value || value.length > 2048) return "";
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
    return url.origin;
  } catch {
    return "";
  }
}
function legacyQuoteSnapshot(version, project) {
  if (!version || typeof version !== "object") return null;
  const totals = version.totals && typeof version.totals === "object" ? version.totals : {};
  const currency = totals.currency || version.currency || project.currency || "ARS";
  const rows = Array.isArray(totals.items) ? totals.items : Array.isArray(version.items) ? version.items : [];
  const lines = rows.filter((row) => row && typeof row === "object").map((row, index) => ({
    id: String(row.id || `legacy-${index + 1}`),
    code: String(row.id || ""),
    description: row.description || "\xCDtem hist\xF3rico",
    unit: row.unit || "u",
    quantity: Number(row.quantity) || 0,
    unitPriceCents: Number(row.unitPriceCents) || 0,
    totalCents: Number(row.lineCents ?? row.totalCents) || 0,
    currency,
    origin: "Snapshot hist\xF3rico"
  }));
  const sum = lines.reduce((value, line) => value + line.totalCents, 0);
  const validity = Number.parseInt(String(version.validity || "").match(/\d{1,3}/)?.[0] || "15", 10);
  return {
    version: version.id || "1",
    issuedAt: version.issuedAt || "",
    validityDays: Number.isInteger(validity) ? validity : 15,
    priceListId: "snapshot-hist\xF3rico",
    priceDate: version.issuedAt || "",
    conditions: version.terms || "",
    professional: version.profile || {},
    project: version.project || null,
    quote: {
      currency,
      lines,
      subtotalCents: Number(totals.materialsCents ?? totals.subtotalCents) || sum,
      discountCents: Number(totals.discountCents) || 0,
      marginCents: Number(totals.marginCents) || 0,
      extraCents: Number(totals.additionalCents ?? totals.extraCents) || 0,
      taxCents: Number(totals.taxCents) || 0,
      totalCents: Number(totals.totalCents) || sum
    },
    rubros: [{ name: "Detalle hist\xF3rico", lines, subtotalCents: sum }],
    missing: []
  };
}
var numberES = (value) => Number(value).toLocaleString("es-AR", { maximumFractionDigits: 2 });
function buildReportDocument(project, kind = "memory", profile = {}, ctx = {}, assetOrigin = "", standalone = false) {
  if (typeof ctx === "string") {
    if (!assetOrigin) assetOrigin = ctx;
    ctx = {};
  }
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) ctx = {};
  const origin = trustedOrigin(assetOrigin);
  const originPath = (path) => origin ? `${origin}${path}` : path;
  const p = project && typeof project === "object" ? project : {};
  const oldVersion = !Array.isArray(p.quotes) && Array.isArray(p.quote?.versions) ? p.quote.versions.slice(-1)[0] : null;
  const currentVersion = Array.isArray(p.quotes) ? p.quotes.slice(-1)[0] : null;
  const quoteSnapshot = kind === "quote" ? currentVersion || legacyQuoteSnapshot(oldVersion, p) : null;
  const displayProject = quoteSnapshot?.project && typeof quoteSnapshot.project === "object" ? { ...p, ...quoteSnapshot.project } : p;
  const pr = profile || {};
  const professional = kind === "quote" && quoteSnapshot?.professional ? quoteSnapshot.professional : kind === "quote" && oldVersion?.profile ? oldVersion.profile : ctx.professional || currentVersion?.professional || {};
  const logo = isSafeLogo(professional.logo) ? `<img src="${escapeHTML(professional.logo)}" alt="" class="report-logo">` : "";
  const professionalText = [
    professional.name,
    professional.license ? `Mat. ${professional.license}` : "",
    professional.company && professional.company !== professional.name ? professional.company : "",
    professional.phone,
    professional.email
  ].filter(Boolean).map(escapeHTML).join(" \xB7 ");
  const head = `${logo}<h1>${escapeHTML(displayProject.name)}</h1><p>Cliente: ${escapeHTML(displayProject.client)} \xB7 Direcci\xF3n: ${escapeHTML(displayProject.siteAddress)} \xB7 Zona: ${escapeHTML(displayProject.zone)}</p>${professionalText ? `<p>Profesional: ${professionalText}</p>` : ""}<p><small>Perfil normativo: ${escapeHTML(pr.name || pr.id || "sin perfil verificado")} ${pr.version ? `v${escapeHTML(pr.version)}` : ""}</small></p>`;
  const foot = "<p><em>No es certificado profesional. Este documento no es un certificado de conformidad y no sustituye la reglamentaci\xF3n vigente ni la inspecci\xF3n en obra. Herramienta de asistencia t\xE9cnica y estimaci\xF3n.</em></p>";
  let body;
  let title;
  if (kind === "quote") {
    title = "Presupuesto";
    const q = quoteSnapshot;
    if (!q) {
      const oldMaterials = Array.isArray(p.materials) ? p.materials : [];
      if (!oldMaterials.length) body = "<p>Sin versi\xF3n emitida.</p>";
      else {
        const currency = p.quote?.currency || p.currency || "ARS";
        body = `<p>Detalle actual, sin snapshot emitido \xB7 Moneda: ${escapeHTML(currency)}</p><table><thead><tr><th>Descripci\xF3n</th><th class="r">Cantidad</th><th>Unidad</th><th class="r">Precio</th></tr></thead><tbody>${oldMaterials.map((line) => `<tr><td>${escapeHTML(line.description)}</td><td class="r">${escapeHTML(line.quantity)}</td><td>${escapeHTML(line.unit || "u")}</td><td class="r">${formatMoney(Number(line.unitPriceCents) || 0, currency)}</td></tr>`).join("")}</tbody></table>`;
      }
    } else {
      const z = q.quote || {};
      const currency = z.currency || p.currency || "ARS";
      const money2 = (value) => formatMoney(Number(value) || 0, currency);
      const rubros = Array.isArray(q.rubros) && q.rubros.length ? q.rubros : [{ name: "Detalle", lines: z.lines || [], subtotalCents: z.subtotalCents || 0 }];
      body = `<p>Presupuesto N\xB0 ${escapeHTML(q.version ?? "1")} \xB7 emitido ${escapeHTML(q.issuedAt)} \xB7 vigencia ${escapeHTML(q.validityDays || 15)} d\xEDas</p>` + rubros.map((r) => `<h3>${escapeHTML(r.name)}</h3><table><thead><tr><th>C\xF3d.</th><th>Descripci\xF3n</th><th class="r">Cant.</th><th>Un.</th><th class="r">P. unit.</th><th class="r">Importe</th><th>Origen</th></tr></thead><tbody>${(r.lines || []).map((line) => `<tr><td>${escapeHTML(line.code || "")}</td><td>${escapeHTML(line.description)}</td><td class="r">${escapeHTML(line.quantity)}</td><td>${escapeHTML(line.unit)}</td><td class="r">${money2(line.unitPriceCents)}</td><td class="r">${money2(line.totalCents)}</td><td>${escapeHTML(line.origin || "")}</td></tr>`).join("")}<tr><th colspan="5">Subtotal ${escapeHTML(r.name)}</th><th class="r">${money2(r.subtotalCents)}</th><th></th></tr></tbody></table>`).join("") + `<table><tr><td>Subtotal</td><td class="r">${money2(z.subtotalCents)}</td></tr><tr><td>Descuento</td><td class="r">\u2212${money2(z.discountCents)}</td></tr><tr><td>Margen</td><td class="r">${money2(z.marginCents)}</td></tr><tr><td>Adicionales</td><td class="r">${money2(z.extraCents)}</td></tr><tr><td>Impuesto</td><td class="r">${money2(z.taxCents)}</td></tr><tr><th>TOTAL ${escapeHTML(currency)}</th><th class="r">${money2(z.totalCents)}</th></tr></table><p><small>Precios seg\xFAn lista ${escapeHTML(q.priceListId || "")} del ${escapeHTML(q.priceDate || "")}. Cantidades estimadas desde plano y reglas configurables.${q.missing?.length ? ` \xCDtems sin precio al emitir: ${q.missing.map(escapeHTML).join(", ")}.` : ""}</small></p>${q.conditions ? `<h3>Condiciones</h3><p>${escapeHTML(q.conditions)}</p>` : ""}`;
    }
  } else if (kind === "unifilar") {
    title = "Esquema unifilar";
    body = ctx.svg || "<p>Sin esquema.</p>";
  } else {
    title = "Memoria t\xE9cnica";
    const lengths = Object.entries(ctx.lengths || {});
    const protections = ctx.protections || [];
    body = (protections.length ? `<h3>Cortocircuito y selectividad (verificaci\xF3n preliminar)</h3><ul>${protections.map((x) => `<li>${escapeHTML(x.name)}: ${escapeHTML(x.sc.status)}${x.sc.checks.map((k) => ` | ${escapeHTML(k.rule)}: ${k.ok ? "cumple" : "NO cumple"} (${escapeHTML(k.got)} vs ${escapeHTML(k.expected)})`).join("")}${x.sc.missing.length ? ` | falta: ${x.sc.missing.map(escapeHTML).join("; ")}` : ""} | selectividad: ${escapeHTML(x.sel.status)}</li>`).join("")}</ul>` : "") + (lengths.length ? `<h3>Recorridos medidos en el plano</h3><ul>${lengths.map(([key, value]) => `<li>${escapeHTML(key)}: ${escapeHTML(value)} m (longitud geom\xE9trica)</li>`).join("")}</ul>` : "") + ((p.circuits || []).map((circuit) => {
      const result = circuit.result;
      const intermediate = result?.intermediate || {};
      if (!result && circuit.calculationSnapshot) {
        const snapshot = circuit.calculationSnapshot;
        const drop = snapshot.voltageDrop || {};
        const section = snapshot.sectionCandidate?.sectionMm2;
        const protection = snapshot.protectionCandidateA;
        return `<h3>${escapeHTML(circuit.name)} <small>(registro heredado)</small></h3><p>P=${escapeHTML(circuit.activePowerW)} W \xB7 V=${escapeHTML(circuit.voltageV)} V \xB7 cos\u03C6=${escapeHTML(circuit.powerFactor)} \xB7 L=${escapeHTML(circuit.lengthM)} m \xB7 R=${circuit.resistanceOhmPerKm != null ? `${numberES(circuit.resistanceOhmPerKm)} \u03A9/km` : "\u2014"}</p><p>Estado: ${escapeHTML(snapshot.status || "INCOMPLETO")} \xB7 ${snapshot.currentA != null ? `${numberES(snapshot.currentA)} A` : "corriente \u2014"} \xB7 ${section != null ? `${numberES(section)} mm\xB2 \xB7 candidata` : "secci\xF3n \u2014"} \xB7 ${protection != null ? `${numberES(protection)} A \xB7 candidata` : "protecci\xF3n \u2014"} \xB7 \u0394V=${drop.volts != null ? `${numberES(drop.volts)} V` : "\u2014"}</p>${Array.isArray(snapshot.missing) && snapshot.missing.length ? `<p>Faltantes: ${snapshot.missing.map(escapeHTML).join(", ")}</p>` : ""}`;
      }
      return `<h3>${escapeHTML(circuit.name)} <small>(${circuit.system === "three" ? "trif\xE1sico" : "monof\xE1sico"})</small></h3><p>P=${escapeHTML(circuit.activePowerW)} W \xB7 V=${escapeHTML(circuit.voltageV)} V \xB7 cos\u03C6=${escapeHTML(circuit.powerFactor)} \xB7 L=${escapeHTML(circuit.lengthM)} m</p>` + (result ? `<p>Estado: ${escapeHTML(result.status)} \xB7 Ib=${intermediate.Ib != null ? intermediate.Ib.toFixed(2) : "\u2014"} A \xB7 Secci\xF3n: ${escapeHTML(intermediate.IzSection ?? "\u2014")} mm\xB2 \xB7 In: ${escapeHTML(intermediate.protectionCandidate ?? "\u2014")} A \xB7 \u0394V: ${intermediate.dropPct != null ? `${intermediate.dropPct.toFixed(2)}%` : "\u2014"}</p><p><small>F\xF3rmulas: ${result.formulas.map(escapeHTML).join(" \xB7 ")}</small></p>${result.warnings.length ? `<ul>${result.warnings.map((warning) => `<li>${escapeHTML(warning)}</li>`).join("")}</ul>` : ""}${result.missing.length ? `<p>Faltantes: ${result.missing.map(escapeHTML).join(", ")}</p>` : ""}` : "<p>Sin c\xE1lculo.</p>");
    }).join("") || "<p>Sin circuitos.</p>");
  }
  const csp = standalone ? `default-src 'none'; img-src data:; style-src '${STANDALONE_CSS_HASH}'; script-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'` : "default-src 'none'; img-src data:; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  const styles = standalone ? `<style>${STANDALONE_CSS}</style>` : `<link rel="stylesheet" href="${escapeHTML(originPath("/src/ui/report.css"))}">`;
  const printScript = standalone ? "" : `<script src="${escapeHTML(originPath("/src/ui/report-print.js"))}" defer><\/script>`;
  const printPrompt = standalone ? '<p class="no-print">Para imprimir o guardar como PDF, usa la opci\xF3n Imprimir del navegador.</p>' : '<div class="no-print"><button type="button" data-print>Imprimir / Guardar PDF</button></div>';
  return `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHTML(displayProject.name)} \xB7 ${title}</title>${styles}${printScript}</head><body><header>${head}</header><main><h2>${title}</h2>${body}</main><footer>${foot}</footer>${printPrompt}</body></html>`;
}

// app-src/src/core/normative/catalog.js
var hasText = (x) => typeof x === "string" && x.trim().length > 0;
function ampacityTableFrom(profile, { method, material, insulation, loaded } = {}) {
  if (!profile || !Array.isArray(profile.rules) || !hasText(method) || !["Cu", "Al"].includes(material) || !hasText(insulation) || !Number.isInteger(Number(loaded))) return [];
  return profile.rules.filter((r) => r && r.key === "ampacity" && Number.isFinite(r.section_mm2) && r.section_mm2 > 0 && Number.isFinite(r.value) && r.value > 0 && r.method === method && r.conditions && r.conditions.material === material && r.conditions.insulation === insulation && Number(r.conditions.loaded) === Number(loaded)).map((r) => ({ section: r.section_mm2, Iz: Number(r.value), ruleId: r.id, source: `${r.standard_id} ${r.edition} ${r.clause_or_table}`.trim() })).sort((a, b) => a.section - b.section);
}
function dropLimitFrom(profile, circuitType) {
  const r = (profile?.rules || []).find((r2) => r2.key === "dv_limit" && Number.isFinite(r2.value) && r2.value > 0 && r2.conditions?.circuit === circuitType);
  return r ? Number(r.value) : null;
}
function parseManualAmpacity(text2) {
  return String(text2 || "").split(/\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [s2, i] = l.split(/[:;,\s]+/).map(Number);
    return { section: s2, Iz: i, source: "tabla manual del usuario" };
  }).filter((r) => Number.isFinite(r.section) && r.section > 0 && Number.isFinite(r.Iz) && r.Iz > 0).sort((a, b) => a.section - b.section);
}

// app-src/src/core/budget.js
var RUBROS = ["Canalizaci\xF3n", "Cableado", "Cajas y accesorios", "Protecciones", "Tableros", "Mano de obra", "Adicionales"];
function buildBudget(project, list) {
  const cur = project.currency;
  if (list.currency !== cur) throw new Error(`Lista en ${list.currency}, presupuesto en ${cur}: no se convierte`);
  const lines = [], missing = [];
  for (const l of project.materials?.lines || []) {
    const q = finalQty(l);
    if (!(q > 0)) continue;
    const item = list.items[l.sku];
    const price = l.sku === "mano-de-obra" ? list.laborRateCentsPerHour || 0 : item && item.active !== false ? item.priceCents : 0;
    if (!(price > 0)) missing.push(l.sku);
    lines.push({
      id: l.key,
      sku: l.sku,
      code: item?.code || l.sku,
      description: item?.description || l.description,
      unit: l.unit,
      quantity: q,
      unitPriceCents: price,
      currency: cur,
      rubro: l.rubro,
      origin: l.override != null ? "calculada con ajuste manual" : "calculada",
      calcQty: l.calcQty,
      adjusted: l.override != null
    });
  }
  for (const m of project.materials?.manual || []) {
    lines.push({ id: m.id, sku: m.sku || null, code: m.sku || "", description: m.description, unit: m.unit, quantity: Number(m.quantity) || 0, unitPriceCents: Math.round((Number(m.price) || 0) * 100), currency: cur, rubro: m.rubro || "Adicionales", origin: "manual" });
  }
  const quote = calculateQuote(lines, { currency: cur, discountCents: Math.round((Number(project.discount) || 0) * 100), marginPercent: project.margin, taxPercent: project.tax, laborCents: 0, extraCents: Math.round((Number(project.extra) || 0) * 100) });
  const rubros = RUBROS.map((name) => {
    const ls = quote.lines.filter((l) => l.rubro === name);
    return { name, lines: ls, subtotalCents: ls.reduce((a, l) => a + l.totalCents, 0) };
  }).filter((r) => r.lines.length);
  return { rubros, quote, missing, currency: cur };
}
function snapshotQuote(project, list, professional) {
  const b = buildBudget(project, list);
  return {
    version: (project.quotes?.length || 0) + 1,
    issuedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    priceListId: list.id,
    priceDate: list.validFrom,
    quote: JSON.parse(JSON.stringify(b.quote)),
    rubros: JSON.parse(JSON.stringify(b.rubros)),
    missing: b.missing,
    conditions: project.conditions || "",
    validityDays: Number(project.validityDays) || 15,
    professional: JSON.parse(JSON.stringify(professional || {})),
    project: { name: project.name || "", client: project.client || "", siteAddress: project.siteAddress || "", zone: project.zone || "" },
    materialsPlanHash: project.materials?.planHash || null
  };
}

// app-src/src/core/catalog.js
var BAD2 = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var safeKey = (k) => typeof k === "string" && k.length > 0 && k.length <= 80 && !BAD2.has(k);
function upsertItem(list, sku, fields = {}) {
  if (!safeKey(sku)) throw new Error("C\xF3digo de material inv\xE1lido");
  const prev = list.items[sku] || {};
  const item = { code: sku, description: "", category: rubroFor(sku), unit: "u", priceCents: 0, supplier: "", notes: "", active: true, demo: false, ...prev, ...fields, updatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) };
  if (!Number.isFinite(item.priceCents) || item.priceCents < 0) throw new Error("Precio inv\xE1lido");
  list.items[sku] = item;
  return item;
}
function setActive(list, sku, active) {
  if (list.items[sku]) list.items[sku].active = !!active;
}
function searchItems(list, q = "", category = "") {
  const s2 = q.trim().toLowerCase();
  return Object.entries(list.items).filter(([k, i]) => (!category || i.category === category) && (!s2 || k.toLowerCase().includes(s2) || (i.description || "").toLowerCase().includes(s2))).sort((a, b) => a[0].localeCompare(b[0]));
}
function ensureSkus(list, lines) {
  for (const l of lines) if (!list.items[l.sku]) upsertItem(list, l.sku, { description: l.description, unit: l.unit, category: l.rubro });
}

// app-src/src/core/unifilar.js
var SVG_WIDTH = 420;
var CENTER_X = 210;
var COL_X = [110, 310];
var MAX_LABEL_LINES = 5;
var MAX_LABEL_CHARS = 24;
function wrapSvgText(value, maxChars = MAX_LABEL_CHARS) {
  const text2 = String(value ?? "\u2014").replace(/\s+/g, " ").trim() || "\u2014";
  const words = text2.split(" ");
  const lines = [];
  let line = "";
  for (let word of words) {
    while (word.length > maxChars) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!word) continue;
    if (!line) line = word;
    else if (line.length + word.length + 1 <= maxChars) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= MAX_LABEL_LINES) return lines;
  const visible = lines.slice(0, MAX_LABEL_LINES);
  visible[MAX_LABEL_LINES - 1] = `${visible[MAX_LABEL_LINES - 1].slice(0, maxChars - 1)}\u2026`;
  return visible;
}
function svgTextLines(lines, x, y, { size = 9, bold = false, color = "#111" } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}"${bold ? ' font-weight="bold"' : ""} fill="${color}">${lines.map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : 12}">${escapeHTML(line)}</tspan>`).join("")}</text>`;
}
function numericProtection(circuit, intermediate) {
  if (intermediate.protectionCandidate != null && Number.isFinite(Number(intermediate.protectionCandidate))) {
    return String(intermediate.protectionCandidate);
  }
  const declared = String(circuit.protections || "").split(/[\s,;]+/).map(Number).find((value) => Number.isFinite(value) && value > 0);
  return declared == null ? "?" : String(declared);
}
function labelCircuit(circuit) {
  const intermediate = circuit.result?.intermediate || {};
  const section = circuit.section || intermediate.IzSection || "?";
  const conductorCount = Array.isArray(circuit.conductors) && circuit.conductors.length || (circuit.system === "three" ? 4 : 2);
  const hasPE = circuit.includePE !== false;
  const conductors = `${Math.max(1, conductorCount - (hasPE ? 1 : 0))}x${String(section).replace(".", ",")}${hasPE ? "+T" : ""} mm\xB2`;
  return {
    name: wrapSvgText(circuit.name || "Circuito"),
    spec: wrapSvgText(conductors),
    power: wrapSvgText(`${circuit.activePowerW ?? "\u2014"} W`),
    intermediate
  };
}
function svgUnifilar(project = {}) {
  const circuits = Array.isArray(project.circuits) ? project.circuits : [];
  const labels = circuits.map(labelCircuit);
  const rows = [];
  for (let index = 0; index < circuits.length; index += 2) {
    const rowLabels = labels.slice(index, index + 2);
    const maxNames = Math.max(1, ...rowLabels.map((item) => item.name.length));
    const maxSpecs = Math.max(1, ...rowLabels.map((item) => item.spec.length));
    const maxPowers = Math.max(1, ...rowLabels.map((item) => item.power.length));
    rows.push({
      start: index,
      labels: rowLabels,
      maxNames,
      maxSpecs,
      maxPowers,
      height: 112 + maxNames * 12 + 5 + maxSpecs * 12 + 5 + maxPowers * 12 + 12
    });
  }
  const busStartY = 142;
  const totalRowsHeight = rows.reduce((sum, row) => sum + row.height, 0);
  const height = Math.max(420, busStartY + totalRowsHeight + 38);
  const projectName = String(project.name || "Proyecto").trim() || "Proyecto";
  const title = projectName.length > 44 ? `${projectName.slice(0, 43)}\u2026` : projectName;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_WIDTH} ${height}" width="${SVG_WIDTH}" height="${height}" role="img" aria-label="Esquema unifilar de ${escapeHTML(projectName)}" font-family="Arial,sans-serif" font-size="10">`);
  out.push(`<title>Esquema unifilar b\xE1sico \u2014 ${escapeHTML(projectName)}</title>`);
  out.push(`<rect width="${SVG_WIDTH}" height="${height}" fill="#fff"/>`);
  out.push(`<text x="12" y="20" font-size="11" font-weight="bold">Esquema unifilar \u2014 ${escapeHTML(title)}</text>`);
  out.push(`<rect x="${CENTER_X - 82}" y="32" width="164" height="26" fill="none" stroke="#000"/>`);
  out.push(`<text x="${CENTER_X}" y="49" text-anchor="middle" font-size="9">Acometida / medidor</text>`);
  out.push(`<line x1="${CENTER_X}" y1="58" x2="${CENTER_X}" y2="75" stroke="#000"/>`);
  out.push(`<rect x="${CENTER_X - 96}" y="75" width="192" height="38" fill="none" stroke="#000"/>`);
  out.push(`<text x="${CENTER_X}" y="90" text-anchor="middle" font-size="9">Protecci\xF3n general / diferencial</text>`);
  out.push(`<text x="${CENTER_X}" y="104" text-anchor="middle" font-size="8" fill="#555">Calibres a definir por el profesional</text>`);
  out.push(`<line x1="${CENTER_X}" y1="113" x2="${CENTER_X}" y2="${busStartY}" stroke="#000" stroke-width="2"/>`);
  let rowY = busStartY;
  for (const row of rows) {
    const rowPositions = row.labels.map((_label, localIndex) => COL_X[localIndex]);
    const left = Math.min(CENTER_X, ...rowPositions);
    const right = Math.max(CENTER_X, ...rowPositions);
    out.push(`<line x1="${left}" y1="${rowY}" x2="${right}" y2="${rowY}" stroke="#000" stroke-width="2"/>`);
    row.labels.forEach((label, localIndex) => {
      const index = row.start + localIndex;
      const circuit = circuits[index];
      const x = COL_X[localIndex];
      const color = circuitColor(index);
      const boxY = rowY + 16;
      const circleY = rowY + 72;
      const nameY = rowY + 98;
      const specY = nameY + row.maxNames * 12 + 5;
      const powerY = specY + row.maxSpecs * 12 + 5;
      const poles = circuit.poles || (circuit.system === "three" ? 3 : 1);
      out.push(`<line x1="${x}" y1="${rowY}" x2="${x}" y2="${boxY}" stroke="${color}" stroke-width="2"/>`);
      out.push(`<rect x="${x - 40}" y="${boxY}" width="80" height="38" fill="none" stroke="#000"/>`);
      out.push(`<text x="${x}" y="${boxY + 15}" text-anchor="middle" font-size="9">${escapeHTML(poles)}P</text>`);
      out.push(`<text x="${x}" y="${boxY + 30}" text-anchor="middle" font-size="8" font-weight="bold">${escapeHTML(numericProtection(circuit, label.intermediate))} A ${escapeHTML(circuit.curve || "C")}</text>`);
      out.push(`<line x1="${x}" y1="${boxY + 38}" x2="${x}" y2="${circleY - 12}" stroke="${color}" stroke-width="2"/>`);
      out.push(`<circle cx="${x}" cy="${circleY}" r="11" fill="${color}"/>`);
      out.push(`<text x="${x}" y="${circleY + 3}" text-anchor="middle" fill="#fff" font-size="8" font-weight="bold">C${index + 1}</text>`);
      out.push(svgTextLines(label.name, x, nameY, { bold: true, size: 9 }));
      out.push(svgTextLines(label.spec, x, specY, { size: 8 }));
      out.push(svgTextLines(label.power, x, powerY, { size: 8, color: "#555" }));
    });
    rowY += row.height;
  }
  out.push(`<text x="12" y="${height - 12}" font-size="7.5" fill="#555">Esquema ilustrativo generado por ElectroPro. No es certificado ni plano oficial; verificar con el profesional matriculado.</text>`);
  out.push("</svg>");
  return out.join("");
}

// app-src/src/data/demo.js
var chain = (start, pts) => {
  const left = [...pts];
  let cur = start;
  const path = [{ ...start }];
  while (left.length) {
    left.sort((a, b) => dist(cur, a) - dist(cur, b));
    const n = left.shift();
    const seg = manhattan(cur, n, true);
    path.push(...seg.slice(1));
    cur = n;
  }
  return path;
};
function buildDemoProject() {
  const plan = createPlan();
  addRoom(plan, { x: 0, y: 0, w: 5, h: 4 }, "Estar");
  addRoom(plan, { x: 5, y: 0, w: 4, h: 3.5 }, "Dormitorio");
  addRoom(plan, { x: 0, y: 4, w: 3.5, h: 3 }, "Cocina");
  addRoom(plan, { x: 3.5, y: 4, w: 2, h: 2.5 }, "Ba\xF1o");
  const tab = addElement(plan, "tablero", { x: 0.3, y: 3.9 });
  const L = [[1.25, 1], [3.75, 1], [2.5, 3], [6, 1.2], [8, 2.5], [1, 5], [2.8, 6], [4.5, 5.2]];
  const sw = [[0.4, 3.4], [5.2, 0.4], [0.3, 4.3], [3.7, 4.3]];
  const T = [[0.2, 0.8], [4.8, 0.8], [0.2, 2.5], [4.8, 2.5], [2.5, 3.8], [5.2, 1.5], [8.8, 1.5], [7, 3.3], [8.8, 3], [0.2, 5.5], [3.3, 5.2], [1.8, 6.8]];
  L.forEach(([x, y]) => addElement(plan, "ilum", { x, y }, "c1"));
  sw.forEach(([x, y]) => addElement(plan, "interruptor", { x, y }, "c1"));
  T.forEach(([x, y]) => addElement(plan, "tc10", { x, y }, "c2"));
  addRoute(plan, chain(tab, [...L, ...sw].map(([x, y]) => ({ x, y }))), "c1", { conduit: '3/4"', level: "techo" });
  addRoute(plan, chain(tab, T.map(([x, y]) => ({ x, y }))), "c2", { conduit: '3/4"', level: "zocalo" });
  return {
    id: "demo-san-martin",
    name: "Residencia San Mart\xEDn (DATOS DE PRUEBA)",
    client: "Juan P\xE9rez (ficticio)",
    siteAddress: "Av. San Mart\xEDn 1542, PB (ficticio)",
    zone: "CABA",
    currency: "ARS",
    wastePercent: 10,
    complexity: "mamposteria",
    margin: 15,
    tax: 21,
    discount: 0,
    extra: 0,
    conditions: "DATOS DE PRUEBA. Plano sint\xE9tico; sin valor t\xE9cnico ni comercial.",
    validityDays: 15,
    circuits: [
      { id: "c1", name: "IUG - Iluminaci\xF3n (8 bocas)", system: "single", activePowerW: "480", voltageV: "220", powerFactor: "0.9", efficiency: "1", lengthM: "", loadedConductors: "2", section: "1.5", material: "Cu", protections: "10", curve: "C", poles: 1, board: "TP", includePE: true, dropLimit: "", R: "", X: "", estR: false, Kt: "", Kg: "", method: "", insulation: "", loads: [] },
      { id: "c2", name: "TUG - Tomacorrientes (12 bocas)", system: "single", activePowerW: "2200", voltageV: "220", powerFactor: "0.9", efficiency: "1", lengthM: "", loadedConductors: "2", section: "2.5", material: "Cu", protections: "20", curve: "C", poles: 1, board: "TP", includePE: true, dropLimit: "", R: "", X: "", estR: false, Kt: "", Kg: "", method: "", insulation: "", loads: [] }
    ],
    points: {},
    boards: {},
    quotes: [],
    plan,
    materials: { lines: [], manual: [], rules: JSON.parse(JSON.stringify(DEFAULT_RULES)), planHash: null },
    history: [{ at: (/* @__PURE__ */ new Date()).toISOString(), text: "Proyecto de demostraci\xF3n creado (datos sint\xE9ticos)" }],
    schemaVersion: 3,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
var FICT = { cable: 5e3, canio: 2500, curva: 800, fijaciones: 300, caja: 1500, modulo: 2500, tapa: 1200, termica: 9e3, diferencial: 25e3, gabinete: 4e4 };
function demoPriceList(lines) {
  const list = newPriceList({ zone: "CABA", currency: "ARS" });
  list.laborRateCentsPerHour = 8e5;
  for (const l of lines) {
    if (l.sku === "mano-de-obra") continue;
    const k = Object.keys(FICT).find((p) => l.sku.startsWith(p));
    upsertItem(list, l.sku, { description: l.description + " [PRECIO FICTICIO]", unit: l.unit, priceCents: FICT[k] || 1e3, demo: true });
  }
  return list;
}

// app-src/src/data/store.js
var DB_NAME = "electropro-local";
var DB_VERSION = 1;
var db = null;
async function openStore() {
  if (db) return db;
  return new Promise((resolve2, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("projects")) d.createObjectStore("projects", { keyPath: "id" });
      if (!d.objectStoreNames.contains("settings")) d.createObjectStore("settings", { keyPath: "key" });
    };
    req.onsuccess = () => {
      db = req.result;
      db.onversionchange = () => {
        db.close();
        db = null;
      };
      resolve2(db);
    };
    req.onerror = () => reject(req.error);
  });
}
var run = async (store, mode, fn) => {
  const d = await openStore();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, mode);
    const r = fn(tx.objectStore(store));
    tx.oncomplete = () => res(r ? r.result : void 0);
    tx.onabort = () => rej(tx.error || new Error("Transacci\xF3n IndexedDB abortada"));
    tx.onerror = () => rej(tx.error || new Error("Error de transacci\xF3n IndexedDB"));
  });
};
var assertValid = (errors, label) => {
  if (errors.length) throw new TypeError(`${label}: ${errors[0]}`);
};
var saveProject = async (p) => {
  assertValid(validateProject2(p), "Proyecto rechazado");
  await run("projects", "readwrite", (s2) => s2.put(p));
  return p;
};
var listProjects = () => run("projects", "readonly", (s2) => s2.getAll());
var deleteProject = (id) => run("projects", "readwrite", (s2) => s2.delete(id));
var getSetting = async (key) => {
  const r = await run("settings", "readonly", (s2) => s2.get(key));
  return r ? r.value : void 0;
};
var putSetting = (key, value) => {
  assertValid(validateSetting(key, value), "Ajuste rechazado");
  return run("settings", "readwrite", (s2) => s2.put({ key, value }));
};
async function exportAll() {
  const projects = await listProjects();
  const settings = await run("settings", "readonly", (s2) => s2.getAll());
  return { app: "electropro", exportedAt: (/* @__PURE__ */ new Date()).toISOString(), projects, settings };
}
async function importAll(json) {
  const parsed = typeof json === "string" ? JSON.parse(json) : json;
  const data = normalizeImportPayload(parsed);
  const projects = data.projects.map(migrateProject);
  const settings = data.settings || [];
  const d = await openStore();
  return new Promise((resolve2, reject) => {
    const tx = d.transaction(["projects", "settings"], "readwrite");
    let settled = false;
    const fail2 = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve2(projects.length);
      }
    };
    tx.onabort = () => fail2(tx.error || new Error("Importaci\xF3n cancelada; no se aplicaron cambios"));
    tx.onerror = () => fail2(tx.error || new Error("Fall\xF3 la importaci\xF3n; no se aplicaron cambios"));
    try {
      const ps = tx.objectStore("projects"), ss = tx.objectStore("settings");
      for (const project of projects) ps.put(project);
      for (const setting of settings) ss.put(setting);
    } catch (error) {
      try {
        tx.abort();
      } catch {
      }
      fail2(error);
    }
  });
}

// app-src/src/ui/planEditor.js
var _PlanEditor_instances, bind_fn, pt_fn, snapWorld_fn, down_fn, move_fn, up_fn, tap_fn;
var PlanEditor = class {
  constructor(canvas, host) {
    __privateAdd(this, _PlanEditor_instances);
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.host = host;
    this.view = { k: 40, ox: 20, oy: 20 };
    this.tool = "select";
    this.elType = "ilum";
    this.ortho = true;
    this.sel = null;
    this.draft = [];
    this.cursor = null;
    this.history = new History();
    this.ptrs = /* @__PURE__ */ new Map();
    this.g = null;
    this.image = null;
    this.imgScale = 0.01;
    this.calib = [];
    __privateMethod(this, _PlanEditor_instances, bind_fn).call(this);
    this.resize();
  }
  get plan() {
    return this.host.getPlan();
  }
  commit(fn) {
    this.history.push(this.plan);
    fn(this.plan);
    this.host.onChange();
    this.render();
  }
  setTool(t) {
    this.tool = t;
    this.draft = [];
    this.calib = [];
    this.render();
  }
  finishRoute() {
    if (this.draft.length < 2) return this.host.toast("Marque al menos 2 puntos");
    const cid = this.host.getActive();
    if (!cid) return this.host.toast("Elija un circuito");
    const props = this.host.getRouteProps();
    try {
      this.commit((p) => {
        this.sel = { kind: "routes", id: addRoute(p, this.draft, cid, props).id };
      });
      this.draft = [];
      this.host.onSelect(this.sel);
    } catch (x) {
      this.host.toast(x.message);
    }
    this.render();
  }
  cancelRoute() {
    this.draft = [];
    this.render();
  }
  undoRoutePoint() {
    this.draft.pop();
    this.render();
  }
  undo() {
    const p = this.history.undo(this.plan);
    if (p) {
      Object.assign(this.plan, p);
      this.sel = null;
      this.host.onChange();
      this.host.onSelect(null);
      this.render();
    }
  }
  redo() {
    const p = this.history.redo(this.plan);
    if (p) {
      Object.assign(this.plan, p);
      this.sel = null;
      this.host.onChange();
      this.host.onSelect(null);
      this.render();
    }
  }
  deleteSelected() {
    if (!this.sel) return;
    const id = this.sel.id;
    this.commit((p) => removeById(p, id));
    this.sel = null;
    this.host.onSelect(null);
  }
  update(fn) {
    this.commit(fn);
  }
  setImage(img) {
    this.image = img;
    this.imgScale = 10 / img.naturalWidth;
    this.render();
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, w = this.cv.clientWidth || 320, h = this.cv.clientHeight || 360;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = w;
    this.H = h;
    this.render();
  }
  fit() {
    const b = planBounds(this.plan);
    if (!b) {
      this.view = { k: 40, ox: 20, oy: 20 };
      return this.render();
    }
    const m = 24, k = Math.min((this.W - 2 * m) / Math.max(b.w, 1), (this.H - 2 * m) / Math.max(b.h, 1));
    this.view = { k, ox: m - b.x * k + (this.W - 2 * m - b.w * k) / 2, oy: m - b.y * k + (this.H - 2 * m - b.h * k) / 2 };
    this.render();
  }
  render() {
    const x = this.ctx, v2 = this.view, plan = this.plan, cs = this.host.getCircuits();
    x.clearRect(0, 0, this.W, this.H);
    x.fillStyle = "#0d1117";
    x.fillRect(0, 0, this.W, this.H);
    if (this.image) {
      const o = toScreen({ x: 0, y: 0 }, v2), k = v2.k * this.imgScale;
      x.globalAlpha = 0.55;
      x.drawImage(this.image, o.x, o.y, this.image.naturalWidth * k, this.image.naturalHeight * k);
      x.globalAlpha = 1;
    }
    if (v2.k >= 14) {
      x.strokeStyle = "#1c2430";
      x.lineWidth = 1;
      x.beginPath();
      const a = toWorld({ x: 0, y: 0 }, v2), b = toWorld({ x: this.W, y: this.H }, v2);
      for (let gx = Math.floor(a.x); gx <= b.x; gx++) {
        const s2 = toScreen({ x: gx, y: 0 }, v2).x;
        x.moveTo(s2, 0);
        x.lineTo(s2, this.H);
      }
      for (let gy = Math.floor(a.y); gy <= b.y; gy++) {
        const s2 = toScreen({ x: 0, y: gy }, v2).y;
        x.moveTo(0, s2);
        x.lineTo(this.W, s2);
      }
      x.stroke();
    }
    const colorOf = (id) => {
      const i = cs.findIndex((c) => c.id === id);
      return i < 0 ? "#8b949e" : circuitColor(i);
    };
    x.font = "11px system-ui";
    x.textBaseline = "middle";
    for (const r of plan.rooms) {
      const a = toScreen(r, v2);
      const sel = this.sel?.id === r.id;
      x.fillStyle = "rgba(120,140,170,.10)";
      x.fillRect(a.x, a.y, r.w * v2.k, r.h * v2.k);
      x.strokeStyle = sel ? "#f2a93b" : "#8b9bb4";
      x.lineWidth = sel ? 3 : 2;
      x.strokeRect(a.x, a.y, r.w * v2.k, r.h * v2.k);
      x.fillStyle = "#c9d4e6";
      x.textAlign = "left";
      x.fillText(`${r.name}  ${r.w.toFixed(2)}\xD7${r.h.toFixed(2)} m`, a.x + 6, a.y + 12);
    }
    for (const r of plan.routes) {
      const sel = this.sel?.id === r.id;
      x.strokeStyle = colorOf(r.circuitId);
      x.lineWidth = sel ? 5 : 3;
      x.setLineDash(r.level === "zocalo" ? [8, 5] : []);
      x.beginPath();
      r.points.forEach((p, i) => {
        const s2 = toScreen(p, v2);
        i ? x.lineTo(s2.x, s2.y) : x.moveTo(s2.x, s2.y);
      });
      x.stroke();
      x.setLineDash([]);
      const m = toScreen(r.points[Math.floor(r.points.length / 2)], v2);
      x.fillStyle = "#fff";
      x.textAlign = "center";
      x.fillText(`${routeLengthM(r).toFixed(1)} m`, m.x, m.y - 9);
    }
    if (this.draft.length) {
      x.strokeStyle = "#f2a93b";
      x.lineWidth = 3;
      x.setLineDash([6, 4]);
      x.beginPath();
      this.draft.forEach((p, i) => {
        const s2 = toScreen(p, v2);
        i ? x.lineTo(s2.x, s2.y) : x.moveTo(s2.x, s2.y);
      });
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = "#f2a93b";
      x.textAlign = "left";
      x.fillText(`${polylineLength(this.draft).toFixed(2)} m`, toScreen(this.draft[this.draft.length - 1], v2).x + 8, toScreen(this.draft[this.draft.length - 1], v2).y - 8);
    }
    for (const e of plan.elements) {
      const s2 = toScreen(e, v2), col = e.type === "tablero" ? "#e6edf3" : colorOf(e.circuitId), sel = this.sel?.id === e.id;
      x.fillStyle = col;
      x.strokeStyle = sel ? "#f2a93b" : "#0d1117";
      x.lineWidth = sel ? 3 : 2;
      if (e.type === "tablero") {
        x.fillRect(s2.x - 9, s2.y - 9, 18, 18);
        x.strokeRect(s2.x - 9, s2.y - 9, 18, 18);
        x.fillStyle = "#000";
        x.textAlign = "center";
        x.fillText("TP", s2.x, s2.y);
      } else {
        x.beginPath();
        x.arc(s2.x, s2.y, 9, 0, 7);
        x.fill();
        x.stroke();
        x.fillStyle = "#000";
        x.textAlign = "center";
        x.font = "bold 9px system-ui";
        x.fillText(ELEMENT_TYPES[e.type].short, s2.x, s2.y);
        x.font = "11px system-ui";
      }
    }
    if (this.tool === "room" && this.g?.mode === "room") {
      const a = toScreen(this.g.a, v2), b = toScreen(this.g.b, v2);
      x.strokeStyle = "#f2a93b";
      x.setLineDash([5, 4]);
      x.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      x.setLineDash([]);
      x.fillStyle = "#f2a93b";
      x.textAlign = "left";
      x.fillText(`${Math.abs(this.g.b.x - this.g.a.x).toFixed(2)}\xD7${Math.abs(this.g.b.y - this.g.a.y).toFixed(2)} m`, b.x + 6, b.y);
    }
    x.fillStyle = "#ef4444";
    for (const p of this.calib) {
      const s2 = toScreen(p, v2);
      x.beginPath();
      x.arc(s2.x, s2.y, 6, 0, 7);
      x.fill();
    }
    x.strokeStyle = "#e6edf3";
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(12, this.H - 14);
    x.lineTo(12 + v2.k, this.H - 14);
    x.stroke();
    x.fillStyle = "#e6edf3";
    x.textAlign = "left";
    x.fillText("1 m", 16 + v2.k, this.H - 14);
  }
};
_PlanEditor_instances = new WeakSet();
bind_fn = function() {
  const c = this.cv;
  c.addEventListener("pointerdown", (e) => __privateMethod(this, _PlanEditor_instances, down_fn).call(this, e));
  c.addEventListener("pointermove", (e) => __privateMethod(this, _PlanEditor_instances, move_fn).call(this, e));
  c.addEventListener("pointerup", (e) => __privateMethod(this, _PlanEditor_instances, up_fn).call(this, e));
  c.addEventListener("pointercancel", (e) => {
    this.ptrs.delete(e.pointerId);
    this.g = null;
  });
  c.addEventListener("wheel", (e) => {
    e.preventDefault();
    this.view = zoomAt(this.view, __privateMethod(this, _PlanEditor_instances, pt_fn).call(this, e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    this.render();
  }, { passive: false });
};
pt_fn = function(e) {
  const r = this.cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
snapWorld_fn = function(s2, tol = 0.3) {
  const w = toWorld(s2, this.view);
  const near = this.plan.elements.map((el) => ({ el, d: dist(el, w) })).filter((x) => x.d <= tol).sort((a, b) => a.d - b.d)[0];
  return near ? { x: near.el.x, y: near.el.y } : snapPoint(w, this.plan.settings.snapM);
};
down_fn = function(e) {
  this.cv.setPointerCapture(e.pointerId);
  const s2 = __privateMethod(this, _PlanEditor_instances, pt_fn).call(this, e);
  this.ptrs.set(e.pointerId, s2);
  if (this.ptrs.size === 2) {
    const [a, b] = [...this.ptrs.values()];
    this.g = { mode: "pinch", d: dist(a, b), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    return;
  }
  this.g = { mode: "tap", start: s2, last: s2, moved: false };
  if (this.tool === "hand") this.g.mode = "pan";
  else if (this.tool === "select") {
    const h = hitTest(this.plan, toWorld(s2, this.view), 0.3 / Math.max(1, this.view.k / 40));
    if (h && h.kind === "elements") {
      this.sel = h;
      this.host.onSelect(h);
      this.g.mode = "drag";
      this.g.id = h.id;
      this.g.pushed = false;
    } else if (!h) this.g.mode = "pan";
  } else if (this.tool === "room") {
    this.g.mode = "room";
    this.g.a = __privateMethod(this, _PlanEditor_instances, snapWorld_fn).call(this, s2, 0);
    this.g.b = this.g.a;
  }
  this.render();
};
move_fn = function(e) {
  const s2 = __privateMethod(this, _PlanEditor_instances, pt_fn).call(this, e);
  this.cursor = s2;
  if (!this.ptrs.has(e.pointerId)) {
    if (this.tool === "route" && this.draft.length) this.render();
    return;
  }
  this.ptrs.set(e.pointerId, s2);
  const g = this.g;
  if (!g) return;
  if (g.mode === "pinch" && this.ptrs.size === 2) {
    const [a, b] = [...this.ptrs.values()];
    const d = dist(a, b), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    this.view = zoomAt(this.view, mid, d / g.d);
    this.view.ox += mid.x - g.mid.x;
    this.view.oy += mid.y - g.mid.y;
    g.d = d;
    g.mid = mid;
    this.render();
    return;
  }
  if (dist(s2, g.start) > 6) g.moved = true;
  if (g.mode === "pan" && g.moved) {
    this.view.ox += s2.x - g.last.x;
    this.view.oy += s2.y - g.last.y;
    g.last = s2;
    this.render();
  } else if (g.mode === "drag" && g.moved) {
    if (!g.pushed) {
      this.history.push(this.plan);
      g.pushed = true;
    }
    const el = this.plan.elements.find((x) => x.id === g.id);
    const p = __privateMethod(this, _PlanEditor_instances, snapWorld_fn).call(this, s2, 0);
    el.x = p.x;
    el.y = p.y;
    this.render();
  } else if (g.mode === "room") {
    g.b = __privateMethod(this, _PlanEditor_instances, snapWorld_fn).call(this, s2, 0);
    this.render();
  }
};
up_fn = function(e) {
  this.ptrs.delete(e.pointerId);
  const g = this.g;
  if (!g) return;
  if (g.mode === "pinch") {
    if (this.ptrs.size < 2) this.g = null;
    return;
  }
  this.g = null;
  const s2 = __privateMethod(this, _PlanEditor_instances, pt_fn).call(this, e);
  if (g.mode === "drag" && g.moved) {
    this.host.onChange();
    this.render();
    return;
  }
  if (g.mode === "room") {
    const a = g.a, b = g.b;
    const r = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    try {
      this.commit((p) => {
        this.sel = { kind: "rooms", id: addRoom(p, r).id };
      });
      this.host.onSelect(this.sel);
    } catch (x) {
      this.host.toast(x.message);
      this.render();
    }
    return;
  }
  if (g.moved) return;
  __privateMethod(this, _PlanEditor_instances, tap_fn).call(this, s2);
};
tap_fn = function(s2) {
  const t = this.tool, plan = this.plan;
  if (t === "select") {
    const h = hitTest(plan, toWorld(s2, this.view), 0.3 / Math.max(1, this.view.k / 40));
    this.sel = h;
    this.host.onSelect(h);
  } else if (t === "element") {
    const p = __privateMethod(this, _PlanEditor_instances, snapWorld_fn).call(this, s2, 0);
    const cid = this.host.getActive();
    if (this.elType !== "tablero" && !cid) return this.host.toast("Cree o elija un circuito primero");
    this.commit((pl) => {
      this.sel = { kind: "elements", id: addElement(pl, this.elType, p, cid).id };
    });
    this.host.onSelect(this.sel);
  } else if (t === "route") {
    const p = __privateMethod(this, _PlanEditor_instances, snapWorld_fn).call(this, s2);
    const l = this.draft[this.draft.length - 1];
    if (l && this.ortho) {
      const seg = manhattan(l, p, Math.abs(p.x - l.x) >= Math.abs(p.y - l.y));
      this.draft.push(...seg.slice(1));
    } else this.draft.push(p);
  } else if (t === "delete") {
    const h = hitTest(plan, toWorld(s2, this.view), 0.3);
    if (h) {
      this.commit((pl) => removeById(pl, h.id));
      this.sel = null;
      this.host.onSelect(null);
    }
  } else if (t === "calib") {
    if (!this.image) return this.host.toast("Cargue una imagen de fondo primero");
    this.calib.push(toWorld(s2, this.view));
    if (this.calib.length === 2) {
      const d = dist(this.calib[0], this.calib[1]);
      const real = this.host.ask("Distancia real entre los 2 puntos (m)");
      const v2 = parseFloat(String(real || "").replace(",", "."));
      if (v2 > 0 && d > 0) {
        this.imgScale *= v2 / d;
        this.host.onChange();
        this.host.toast("Escala de imagen calibrada");
      }
      this.calib = [];
    }
  }
  this.render();
};

// app-src/src/core/projection.js
function project3D(p, { yaw = 0.8, pitch = 0.6, k = 30, cx = 0, cy = 0 } = {}) {
  const c = Math.cos(yaw), s2 = Math.sin(yaw);
  const x1 = p.x * c - p.y * s2, y1 = p.x * s2 + p.y * c;
  return { x: cx + x1 * k, y: cy + (y1 * Math.sin(pitch) - p.z * Math.cos(pitch)) * k, depth: y1 };
}

// app-src/src/ui/view3d.js
var View3D = class {
  constructor(canvas, getProject) {
    this.cv = canvas;
    this.get = getProject;
    this.yaw = 0.8;
    this.pitch = 0.6;
    this.k = 22;
    this.g = null;
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.g = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.g) return;
      this.yaw += (e.clientX - this.g.x) * 0.01;
      this.pitch = Math.min(1.4, Math.max(0.1, this.pitch + (e.clientY - this.g.y) * 8e-3));
      this.g = { x: e.clientX, y: e.clientY };
      this.render();
    });
    canvas.addEventListener("pointerup", () => {
      this.g = null;
    });
    canvas.addEventListener("pointercancel", () => {
      this.g = null;
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
    this.resize();
  }
  zoom(f2) {
    this.k = Math.min(120, Math.max(4, this.k * f2));
    this.render();
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, w = this.cv.clientWidth || 320, h = this.cv.clientHeight || 360;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.cv.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = w;
    this.H = h;
    this.render();
  }
  render() {
    const p = this.get(), x = this.cv.getContext("2d");
    x.clearRect(0, 0, this.W, this.H);
    x.fillStyle = "#0d1117";
    x.fillRect(0, 0, this.W, this.H);
    const floors = floorsOf(p);
    let b = null;
    for (const f2 of floors) {
      const fb = planBounds(f2.plan);
      if (fb) b = b ? { x: Math.min(b.x, fb.x), y: Math.min(b.y, fb.y), w: Math.max(b.x + b.w, fb.x + fb.w) - Math.min(b.x, fb.x), h: Math.max(b.y + b.h, fb.y + fb.h) - Math.min(b.y, fb.y) } : fb;
    }
    if (!b) {
      x.fillStyle = "#8b98a9";
      x.fillText("Plano vac\xEDo: dibuje ambientes y recorridos primero", 12, 24);
      return;
    }
    const ctr = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const top = floors[floors.length - 1];
    const zMid = (top.elevationM + top.heightM) / 2;
    const P = (q, z) => project3D({ x: q.x - ctr.x, y: q.y - ctr.y, z: z - zMid }, { yaw: this.yaw, pitch: this.pitch, k: this.k, cx: this.W / 2, cy: this.H / 2 });
    const line = (pts, z, col2, w, dash) => {
      x.strokeStyle = col2;
      x.lineWidth = w;
      x.setLineDash(dash || []);
      x.beginPath();
      pts.forEach((q, i) => {
        const s2 = P(q, typeof z === "function" ? z(i) : z);
        i ? x.lineTo(s2.x, s2.y) : x.moveTo(s2.x, s2.y);
      });
      x.stroke();
      x.setLineDash([]);
    };
    const cs = p.circuits;
    const col = (id) => {
      const i = cs.findIndex((c) => c.id === id);
      return i < 0 ? "#8b949e" : circuitColor(i);
    };
    for (const f2 of floors) {
      const H = f2.id === "base" ? p.materials?.rules?.heights?.wallM || f2.heightM : f2.heightM, z0 = f2.elevationM;
      for (const r of f2.plan.rooms) {
        const c = [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }, { x: r.x, y: r.y }];
        x.fillStyle = "rgba(120,140,170,.10)";
        x.beginPath();
        c.forEach((q, i) => {
          const s2 = P(q, z0);
          i ? x.lineTo(s2.x, s2.y) : x.moveTo(s2.x, s2.y);
        });
        x.fill();
        line(c, z0, "#8b9bb4", 1.5);
        line(c, z0 + H, "rgba(139,155,180,.55)", 1);
        for (const q of c.slice(0, 4)) {
          const a = P(q, z0), d = P(q, z0 + H);
          x.strokeStyle = "rgba(139,155,180,.4)";
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(a.x, a.y);
          x.lineTo(d.x, d.y);
          x.stroke();
        }
        const lb = P({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, z0);
        x.fillStyle = "#c9d4e6";
        x.font = "10px system-ui";
        x.textAlign = "center";
        x.fillText(r.name, lb.x, lb.y);
      }
      for (const r of f2.plan.routes) line(r.points, r.level === "zocalo" ? z0 + 0.15 : z0 + H, col(r.circuitId), 2.5, r.level === "zocalo" ? [6, 4] : []);
      for (const e of f2.plan.elements) {
        const z = e.type === "ilum" || e.type === "caja" ? z0 + H : e.type === "interruptor" ? z0 + 1.1 : e.type === "tablero" ? z0 + 1.6 : z0 + 0.3;
        const s2 = P(e, z);
        x.fillStyle = e.type === "tablero" ? "#e6edf3" : col(e.circuitId);
        x.beginPath();
        x.arc(s2.x, s2.y, 4, 0, 7);
        x.fill();
        if (e.type === "subida") {
          const to = floors.find((q) => q.id === e.toFloor);
          if (to) {
            const a = P(e, z0), d = P(e, to.elevationM);
            x.strokeStyle = col(e.circuitId);
            x.lineWidth = 3;
            x.beginPath();
            x.moveTo(a.x, a.y);
            x.lineTo(d.x, d.y);
            x.stroke();
          }
        }
      }
      const nm = P({ x: b.x, y: b.y }, z0);
      x.fillStyle = "#f2a93b";
      x.textAlign = "left";
      x.font = "bold 11px system-ui";
      x.fillText(f2.name, nm.x - 70, nm.y);
    }
  }
};

// app-src/src/core/shortcircuit.js
var MAG_TRIP_K = { B: 5, C: 10, D: 20 };
var K_COND = { "Cu-PVC": 115, "Cu-XLPE": 143, "Al-PVC": 76, "Al-XLPE": 94 };
var num2 = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;
function insulationKey(material, insulation) {
  const m = material === "Al" ? "Al" : "Cu";
  const i = /xlpe|xlp|epr|reticul/i.test(insulation || "") ? "XLPE" : /pvc/i.test(insulation || "") ? "PVC" : null;
  return i ? `${m}-${i}` : null;
}
function ikEnd({ voltageV, system, IkSourceA, section, material, lengthM, R, X }) {
  if (!num2(voltageV) || !["single", "three"].includes(system) || !num2(IkSourceA) || !num2(section) || !Number.isFinite(lengthM) || lengthM <= 0) return null;
  if (R !== void 0 && R !== null && !num2(R)) return null;
  if (X !== void 0 && X !== null && (!Number.isFinite(X) || X < 0)) return null;
  const U = system === "three" ? voltageV / Math.sqrt(3) : voltageV;
  const Zs = U / IkSourceA;
  const r = num2(R) ? R : estimateResistanceOhmPerKm(section, material || "Cu", 70);
  if (!num2(r)) return null;
  const Rl = 2 * r * lengthM / 1e3, Xl = 2 * (Number.isFinite(X) ? X : 0) * lengthM / 1e3;
  return U / (Zs + Math.hypot(Rl, Xl));
}
function checkShortCircuit(i) {
  const checks = [], missing = [], warnings = [];
  if (!num2(i.IkMaxA)) missing.push("Ik m\xE1x. en el tablero (dato de la distribuidora/medici\xF3n)");
  if (!num2(i.In)) missing.push("In de la protecci\xF3n");
  if (!num2(i.IcuA)) missing.push("Poder de corte de la protecci\xF3n (ficha del fabricante)");
  if (num2(i.IkMaxA) && num2(i.IcuA)) checks.push({ rule: "Icu>=Ik m\xE1x", ok: i.IcuA >= i.IkMaxA, expected: `>=${(i.IkMaxA / 1e3).toFixed(2)} kA`, got: `${(i.IcuA / 1e3).toFixed(2)} kA` });
  if (num2(i.IkMaxA) && num2(i.IkMinA) && i.IkMinA > i.IkMaxA) {
    missing.push("valores Ik m\xEDn./m\xE1x. coherentes");
    warnings.push("Ik m\xEDnima de red supera Ik m\xE1xima: revise las mediciones");
  }
  const k = MAG_TRIP_K[i.curve];
  if (!num2(i.IkMinA)) {
    missing.push("Ik m\xEDn. de red en el tablero (medici\xF3n necesaria para verificar el disparo magn\xE9tico)");
    warnings.push("Sin Ik m\xEDn. de red no se verifica el disparo magn\xE9tico; no se reemplaza por Ik m\xE1x.");
  } else if (num2(i.In) && k) {
    if (!Number.isFinite(i.lengthM) || i.lengthM <= 0) missing.push("longitud real del circuito para calcular Ik al final");
    else {
      const e = ikEnd({ voltageV: i.voltageV, system: i.system, IkSourceA: i.IkMinA, section: i.section, material: i.material, lengthM: i.lengthM, R: i.R, X: i.X });
      if (e == null) missing.push("tensi\xF3n, sistema, longitud y secci\xF3n v\xE1lidos para Ik al final");
      else checks.push({ rule: "Ik m\xEDn final>=disparo magn\xE9tico", ok: e >= k * i.In, expected: `>=${(k * i.In).toFixed(0)} A (${k}xIn curva ${i.curve})`, got: `${e.toFixed(0)} A` });
    }
  } else if (num2(i.In) && !k) missing.push("curva de la protecci\xF3n (B/C/D)");
  if (num2(i.i2tA2s)) {
    const key = insulationKey(i.material, i.insulation), S2 = Number(i.section);
    if (!key || !(S2 > 0)) missing.push("aislaci\xF3n y secci\xF3n para k\xB2S\xB2");
    else checks.push({ rule: "k\xB2S\xB2>=I\xB2t pasante", ok: K_COND[key] ** 2 * S2 * S2 >= i.i2tA2s, expected: `>=${i.i2tA2s.toExponential(2)} A\xB2s`, got: `${(K_COND[key] ** 2 * S2 * S2).toExponential(2)} A\xB2s` });
  } else missing.push("I\xB2t pasante de la protecci\xF3n (fabricante) para verificar el conductor");
  const status = checks.some((c) => !c.ok) ? "NO CONFORME" : missing.length ? "INCOMPLETO" : "ADVERTENCIA";
  warnings.push("Verificaci\xF3n preliminar con datos ingresados por el usuario; no reemplaza el c\xE1lculo de un profesional.");
  return { status, checks, missing: [...new Set(missing)], warnings };
}
function checkSelectivity({ up, down, IkAtDownA, limitA, reference }) {
  const notes = ["La selectividad real depende de las tablas/curvas del fabricante para el par exacto de protecciones."];
  if (!num2(up?.In) || !num2(down?.In)) return { status: "INCOMPLETO", notes: [...notes, "Falta In aguas arriba o abajo"] };
  if (up.In <= down.In) return { status: "NO SELECTIVA", notes: [...notes, "In aguas arriba debe ser mayor que aguas abajo"] };
  const heuristic = up.In >= 1.6 * down.In;
  if (!num2(limitA)) return { status: "NO VERIFICADA", heuristicOk: heuristic, notes: [...notes, `Relaci\xF3n de calibres ${(up.In / down.In).toFixed(2)} (orientativa, no prueba selectividad). Ingrese el l\xEDmite del fabricante.`] };
  if (typeof reference !== "string" || reference.trim().length < 8) return { status: "NO VERIFICADA", heuristicOk: heuristic, notes: [...notes, "Falta referencia trazable con fabricante, modelos, documento y tabla/p\xE1gina; el l\xEDmite ingresado no se considera prueba."] };
  if (!num2(IkAtDownA)) return { status: "INCOMPLETO", notes: [...notes, "Falta Ik en el punto de la protecci\xF3n aguas abajo"] };
  const declared = `Referencia declarada: ${reference.trim().slice(0, 240)}. La app no comprueba autenticidad ni aplicabilidad de la tabla.`;
  return limitA >= IkAtDownA ? { status: "CONDICIONAL (dato declarado por usuario)", notes: [...notes, declared] } : { status: "PARCIAL", notes: [...notes, declared, `Selectiva solo hasta ${(limitA / 1e3).toFixed(2)} kA; Ik en el punto ${(IkAtDownA / 1e3).toFixed(2)} kA`] };
}
function analyzeProtections(project, lengths = {}) {
  const net = project.network || {};
  const out = [];
  for (const c of project.circuits || []) {
    const listed = String(c.protections || "").split(/[ ,;\t]+/).map(Number).find((x) => Number.isFinite(x) && x > 0);
    const In = c.result?.intermediate?.protectionCandidate ?? listed ?? null;
    const plannedLength = Number(lengths[c.id]);
    const enteredLength = Number(c.lengthM);
    const lengthM = Number.isFinite(enteredLength) && enteredLength > 0 ? enteredLength : Number.isFinite(plannedLength) && plannedLength > 0 ? plannedLength : void 0;
    const base = {
      IkMaxA: Number(net.IkMaxKA) * 1e3 || null,
      IkMinA: Number(net.IkMinKA) * 1e3 || null,
      In,
      curve: c.curve || "C",
      IcuA: Number(c.IcuKA) * 1e3 || null,
      i2tA2s: Number(c.i2t) || null,
      voltageV: Number(c.voltageV),
      system: c.system,
      section: Number(c.section || c.result?.intermediate?.IzSection),
      material: c.material,
      insulation: c.insulation,
      lengthM,
      R: c.R === "" || c.R == null ? null : Number(c.R),
      X: c.X === "" || c.X == null ? null : Number(c.X)
    };
    const sc = checkShortCircuit(base);
    const up = net.upstream || {};
    const sel = checkSelectivity({ up: { In: Number(up.In) }, down: { In }, IkAtDownA: base.IkMaxA, limitA: c.selLimitA === "" || c.selLimitA == null ? null : Number(c.selLimitA), reference: c.selReference });
    out.push({ circuitId: c.id, name: c.name, sc, sel });
  }
  return out;
}

// app-src/src/core/normative/import.js
var today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
function parseTable(text2) {
  return String(text2 || "").split(/\n/).map((l, i) => ({ l: l.trim(), i: i + 1 })).filter((x) => x.l).map(({ l, i }) => {
    const p = l.split(/[;\t]/).map((s2) => s2.trim());
    if (p.length < 2) throw new Error(`L\xEDnea ${i}: use "campo;valor"`);
    const v2 = Number(p[1].replace(",", "."));
    if (!Number.isFinite(v2) || v2 <= 0) throw new Error(`L\xEDnea ${i}: valor debe ser finito y mayor que cero`);
    return { label: p[0], value: v2, line: i };
  });
}
function buildRules({ key, text: text2, meta, existingIds = /* @__PURE__ */ new Set() }) {
  if (!["ampacity", "kt", "kg", "dv_limit"].includes(key)) throw new Error("Clave de regla desconocida");
  for (const f2 of ["standard_id", "edition", "clause_or_table"]) if (!String(meta?.[f2] || "").trim()) throw new Error(`Falta ${f2}: toda tabla debe citar su fuente`);
  if (key === "ampacity") {
    for (const f2 of ["method", "material", "insulation", "loaded"]) if (!String(meta?.[f2] ?? "").trim()) throw new Error(`Ampacidad requiere contexto: falta ${f2}`);
    if (!["Cu", "Al"].includes(meta.material)) throw new Error("Material de ampacidad debe ser Cu o Al");
    if (!Number.isInteger(Number(meta.loaded)) || Number(meta.loaded) < 1 || Number(meta.loaded) > 30) throw new Error("Conductores cargados debe estar entre 1 y 30");
  }
  const rows = parseTable(text2);
  if (!rows.length) throw new Error("Tabla vac\xEDa");
  const used = new Set(existingIds);
  const out = [];
  for (const r of rows) {
    const id = `${key}-${meta.method || "x"}-${meta.material || "x"}-${r.label}`.replace(/[^\w.\-]/g, "_");
    let n = 1;
    const base = id;
    let unique = id;
    while (used.has(unique)) unique = `${base}~${n++}`;
    used.add(unique);
    if ((key === "kt" || key === "kg") && r.value > 1) throw new Error(`L\xEDnea ${r.line}: el factor ${key} debe estar en (0,1]`);
    if (key === "dv_limit" && r.value > 100) throw new Error(`L\xEDnea ${r.line}: l\xEDmite de ca\xEDda debe ser \u2264100 %`);
    const rule = {
      id: unique,
      key,
      value: r.value,
      unit: key === "ampacity" ? "A" : key === "dv_limit" ? "%" : "adimensional",
      standard_id: meta.standard_id.trim(),
      edition: meta.edition.trim(),
      corrigenda: meta.corrigenda ? String(meta.corrigenda).split(",").map((s2) => s2.trim()) : [],
      clause_or_table: meta.clause_or_table.trim(),
      method: meta.method || "",
      conditions: { material: meta.material || "", insulation: meta.insulation || "", loaded: meta.loaded ? Number(meta.loaded) : void 0 },
      verified_at: today(),
      validation_state: "pending",
      limitations: meta.limitations || "",
      license_note: "Uso personal; no redistribuir"
    };
    if (key === "ampacity") {
      const s2 = Number(r.label.replace(",", "."));
      if (!(s2 > 0)) throw new Error(`L\xEDnea ${r.line}: secci\xF3n inv\xE1lida "${r.label}"`);
      rule.section_mm2 = s2;
    } else if (key === "dv_limit") rule.conditions = { circuit: r.label };
    else rule.conditions = { ...rule.conditions, label: r.label };
    out.push(rule);
  }
  return out;
}
function addRulesToProfile(profile, rules) {
  const p = profile ? JSON.parse(JSON.stringify(profile)) : { id: "perfil-usuario", name: "Perfil del usuario (borrador)", jurisdiction: "", purpose: "", version: "0.0.1", status: "draft", source_refs: [], reviewed_by: "", reviewed_at: "", rules: [] };
  p.rules.push(...rules);
  p.status = "draft";
  p.reviewed_by = "";
  p.reviewed_at = "";
  return p;
}
function markVerified(profile, reviewer) {
  if (!profile || !Array.isArray(profile.rules) || !profile.rules.length) throw new Error("Perfil vac\xEDo");
  if (String(reviewer || "").trim().length < 3) throw new Error("Indique qui\xE9n revis\xF3 (nombre y matr\xEDcula)");
  const p = JSON.parse(JSON.stringify(profile));
  p.rules.forEach((r) => {
    r.validation_state = "verified";
    r.verified_at = today();
  });
  p.status = "verified";
  p.reviewed_by = String(reviewer).trim().slice(0, 160);
  p.reviewed_at = today();
  p.version = String(p.version || "0.0.1").replace(/-rev.*/, "") + "-rev" + today().replace(/-/g, "");
  const check = validateProfile(p);
  if (!check.ok || !check.verified) throw new Error(`Perfil no verificable: ${check.errors.join("; ") || "revise las reglas y su contexto"}`);
  return p;
}

// app-src/src/ui/navigation.js
function cleanRoute(route, rootRoute) {
  const tab = typeof route?.tab === "string" && route.tab ? route.tab : rootRoute.tab;
  return { tab, sub: tab === "mas" && typeof route?.sub === "string" && route.sub ? route.sub : null };
}
function createRouteHistory({
  history,
  getRoute,
  setRoute,
  render: render2,
  rootRoute = { tab: "plano", sub: null },
  eventTarget = globalThis
}) {
  if (!history || typeof history.pushState !== "function" || typeof history.replaceState !== "function") {
    throw new TypeError("Se requiere una History API compatible.");
  }
  const root = cleanRoute(rootRoute, rootRoute);
  let initialized = false;
  const makeState = (route, depth) => ({
    electroproV06: true,
    depth,
    route: cleanRoute(route, root)
  });
  function onPopState(event) {
    const state = event.state;
    if (state?.electroproV06 && Number.isInteger(state.depth) && state.depth >= 0) {
      setRoute(cleanRoute(state.route, root));
      render2();
      return;
    }
    setRoute(root);
    history.replaceState(makeState(root, 0), "");
    render2();
  }
  function init2() {
    if (initialized) return cleanRoute(getRoute(), root);
    initialized = true;
    const current = history.state;
    if (current?.electroproV06 && Number.isInteger(current.depth) && current.depth >= 0) {
      const route2 = cleanRoute(current.route, root);
      setRoute(route2);
      return route2;
    }
    const route = cleanRoute(getRoute(), root);
    history.replaceState(makeState(route, 0), "");
    return route;
  }
  function navigate(route) {
    if (!initialized) init2();
    const next = cleanRoute(route, root);
    const current = cleanRoute(getRoute(), root);
    if (current.tab === next.tab && current.sub === next.sub) return false;
    const depth = history.state?.electroproV06 ? Math.max(0, history.state.depth || 0) + 1 : 1;
    history.pushState(makeState(next, depth), "");
    setRoute(next);
    render2();
    return true;
  }
  function back() {
    if (!initialized) init2();
    const state = history.state;
    if (!state?.electroproV06 || !Number.isInteger(state.depth) || state.depth <= 0) return false;
    history.back();
    return true;
  }
  if (eventTarget?.addEventListener) eventTarget.addEventListener("popstate", onPopState);
  return { init: init2, navigate, back, onPopState };
}

// node_modules/@capacitor/app/dist/esm/index.js
init_dist();
var App = registerPlugin("App", {
  web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.AppWeb())
});

// app-src/src/ui/mobile-io.js
init_dist();

// node_modules/@capacitor/filesystem/dist/esm/index.js
init_dist();

// node_modules/@capacitor/synapse/dist/synapse.mjs
function s(t) {
  t.CapacitorUtils.Synapse = new Proxy(
    {},
    {
      get(e, n) {
        return new Proxy({}, {
          get(w, o) {
            return (c, p, r) => {
              const i = t.Capacitor.Plugins[n];
              if (i === void 0) {
                r(new Error(`Capacitor plugin ${n} not found`));
                return;
              }
              if (typeof i[o] != "function") {
                r(new Error(`Method ${o} not found in Capacitor plugin ${n}`));
                return;
              }
              (async () => {
                try {
                  const a = await i[o](c);
                  p(a);
                } catch (a) {
                  r(a);
                }
              })();
            };
          }
        });
      }
    }
  );
}
function u(t) {
  t.CapacitorUtils.Synapse = new Proxy(
    {},
    {
      get(e, n) {
        return t.cordova.plugins[n];
      }
    }
  );
}
function f(t = false) {
  typeof window > "u" || (window.CapacitorUtils = window.CapacitorUtils || {}, window.Capacitor !== void 0 && !t ? s(window) : window.cordova !== void 0 && u(window));
}

// node_modules/@capacitor/filesystem/dist/esm/index.js
init_definitions();
var Filesystem = registerPlugin("Filesystem", {
  web: () => Promise.resolve().then(() => (init_web2(), web_exports2)).then((m) => new m.FilesystemWeb())
});
f();

// node_modules/@capacitor/share/dist/esm/index.js
init_dist();
var Share = registerPlugin("Share", {
  web: () => Promise.resolve().then(() => (init_web3(), web_exports3)).then((m) => new m.ShareWeb())
});

// app-src/src/ui/back-policy.js
function createBackPolicy({
  routeBack,
  closeDialog,
  exitApp,
  toast: toast2,
  now = () => Date.now(),
  doublePressMs = 1800
}) {
  let lastRootPress = null;
  return async function handleBack() {
    if (closeDialog?.()) {
      lastRootPress = null;
      return "dialog";
    }
    if (routeBack?.()) {
      lastRootPress = null;
      return "route";
    }
    const currentTime = now();
    if (lastRootPress !== null && currentTime >= lastRootPress && currentTime - lastRootPress < doublePressMs) {
      lastRootPress = null;
      await exitApp?.();
      return "exit";
    }
    lastRootPress = currentTime;
    toast2?.("Est\xE1s en el inicio. Pulsa Atr\xE1s otra vez para salir.");
    return "root-confirmation";
  };
}

// app-src/src/ui/mobile-io.js
var ElectroPrint = registerPlugin("ElectroPrint");
var MAX_EXPORT_BYTES = 15 * 1024 * 1024;
var PRINT_TIMEOUT_MS = 12e4;
var exportDialog = null;
var exportBusy = false;
var isAndroidNative = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
function safeFilename(name) {
  const clean = String(name || "electropro-export").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
  return (clean || "electropro-export").slice(0, 180);
}
function toastStatus(toast2, message) {
  if (typeof toast2 === "function") toast2(message);
}
function browserDownload(filename, content, mimeType) {
  const blob = new Blob(["\uFEFF", content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
  return { saved: false, downloaded: true };
}
function textToBase64(text2, mimeType) {
  return new Promise((resolve2, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const comma = value.indexOf(",");
      if (comma < 0) return reject(new Error("No se pudo codificar el archivo para compartir."));
      resolve2(value.slice(comma + 1));
    };
    reader.onerror = () => reject(reader.error || new Error("No se pudo preparar el archivo para compartir."));
    reader.readAsDataURL(new Blob([text2], { type: mimeType }));
  });
}
function closeExportDialog() {
  const dialog = document.querySelector("#ep-export-dialog[open]");
  if (!dialog) return false;
  dialog.close();
  return true;
}
function ensureExportDialog(toast2) {
  if (exportDialog?.isConnected) return exportDialog;
  const dialog = document.createElement("dialog");
  dialog.id = "ep-export-dialog";
  dialog.className = "ep-export-dialog";
  dialog.innerHTML = `
    <form method="dialog" class="ep-export-card">
      <h2>Guardar o compartir</h2>
      <p class="note ep-export-filename"></p>
      <p class="note">Elige d\xF3nde llevar el archivo. ElectroPro no env\xEDa los datos a un servidor.</p>
      <div class="ep-export-actions">
        <button type="button" class="b" data-export-choice="save">Guardar archivo\u2026</button>
        <button type="button" class="b s" data-export-choice="share">Compartir\u2026</button>
        <button type="submit" class="b s">Cancelar</button>
      </div>
    </form>`;
  dialog.addEventListener("click", async (event) => {
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    const button = event.target.closest("[data-export-choice]");
    if (!button || exportBusy || !dialog._exportPayload) return;
    const payload = dialog._exportPayload;
    exportBusy = true;
    for (const item of dialog.querySelectorAll("[data-export-choice]")) item.disabled = true;
    try {
      if (button.dataset.exportChoice === "save") {
        toastStatus(toast2, "Abriendo el selector de destino\u2026");
        const result = await ElectroPrint.saveFile(payload);
        dialog.close();
        toastStatus(toast2, result?.cancelled ? "Guardado cancelado." : "Archivo guardado en la ubicaci\xF3n elegida.");
      } else {
        toastStatus(toast2, "Preparando archivo para compartir\u2026");
        const path = `${Date.now()}-${payload.filename}`;
        const data = await textToBase64(payload.content, payload.mimeType);
        const { uri } = await Filesystem.writeFile({ path, data, directory: Directory.Cache });
        await Share.share({
          title: payload.filename,
          text: "Archivo exportado desde ElectroPro.",
          files: [uri],
          dialogTitle: "Compartir archivo"
        });
        dialog.close();
        toastStatus(toast2, "Se abri\xF3 la hoja de compartir de Android.");
        setTimeout(() => Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {
        }), 15 * 6e4);
      }
    } catch (error) {
      const message = String(error?.message || error || "Error desconocido");
      if (/cancel|canceled|cancelled/i.test(message)) toastStatus(toast2, "Acci\xF3n cancelada; el proyecto sigue abierto.");
      else toastStatus(toast2, `No se pudo exportar: ${message.slice(0, 180)}`);
    } finally {
      exportBusy = false;
      for (const item of dialog.querySelectorAll("[data-export-choice]")) item.disabled = false;
      if (dialog.open) dialog.querySelector('[data-export-choice="save"]')?.focus();
      dialog._exportPayload = null;
    }
  });
  dialog.addEventListener("close", () => {
    dialog._exportPayload = null;
    exportBusy = false;
  });
  document.body.append(dialog);
  exportDialog = dialog;
  return dialog;
}
function browserPrint(html) {
  return new Promise((resolve2, reject) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("title", "Vista de impresi\xF3n de ElectroPro");
    frame.setAttribute("aria-hidden", "true");
    Object.assign(frame.style, {
      position: "fixed",
      left: "0",
      top: "0",
      width: "2px",
      height: "2px",
      border: "0",
      opacity: "0.01",
      zIndex: "-1"
    });
    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      frame.remove();
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("La impresi\xF3n no respondi\xF3 dentro del tiempo esperado."));
    }, PRINT_TIMEOUT_MS);
    frame.addEventListener("error", () => {
      cleanup();
      reject(new Error("No se pudo preparar la vista de impresi\xF3n."));
    }, { once: true });
    frame.addEventListener("load", () => {
      try {
        const target = frame.contentWindow;
        if (!target || typeof target.print !== "function") throw new Error("Este navegador no ofrece impresi\xF3n.");
        target.addEventListener("afterprint", () => {
          cleanup();
          resolve2({ printed: true });
        }, { once: true });
        target.focus();
        setTimeout(() => {
          try {
            target.print();
            resolve2({ printed: true });
          } catch (error) {
            cleanup();
            reject(error);
          }
        }, 150);
      } catch (error) {
        cleanup();
        reject(error);
      }
    }, { once: true });
    document.body.append(frame);
    frame.srcdoc = html;
  });
}
async function printReport(html, jobName = "ElectroPro") {
  if (typeof html !== "string" || !html.trim()) throw new TypeError("El informe est\xE1 vac\xEDo.");
  if (isAndroidNative()) return ElectroPrint.printDocument({ html, jobName: safeFilename(jobName) });
  return browserPrint(html);
}
async function exportTextFile({ filename, content, mimeType, toast: toast2 }) {
  const safeName = safeFilename(filename);
  if (typeof content !== "string") throw new TypeError("El contenido del archivo debe ser texto.");
  const byteLength = new TextEncoder().encode(content).byteLength;
  if (byteLength > MAX_EXPORT_BYTES) throw new RangeError("El archivo supera el l\xEDmite de 15 MiB.");
  if (!/^(text\/(html|plain|css)|image\/svg\+xml|application\/(json|pdf))$/.test(mimeType)) {
    throw new TypeError("Tipo de archivo no permitido para exportar.");
  }
  if (!isAndroidNative()) return browserDownload(safeName, content, mimeType);
  const dialog = ensureExportDialog(toast2);
  dialog._exportPayload = { filename: safeName, content, mimeType };
  dialog.querySelector(".ep-export-filename").textContent = safeName;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[data-export-choice="save"]')?.focus();
  return { pending: true };
}
function closeTopDialog() {
  return closeExportDialog();
}
async function installAndroidBackButton({ routeBack, toast: toast2 }) {
  if (!isAndroidNative()) return false;
  const handleBack = createBackPolicy({
    routeBack,
    closeDialog: closeTopDialog,
    exitApp: async () => {
      try {
        await App.exitApp();
      } catch (error) {
        toastStatus(toast2, `No se pudo cerrar ElectroPro: ${String(error?.message || error).slice(0, 140)}`);
      }
    },
    toast: toast2
  });
  await App.addListener("backButton", handleBack);
  return true;
}

// app-src/app.js
var NAV = [["plano", "Plano", "\u25A6"], ["circuitos", "Circuitos", "\u03DF"], ["computo", "C\xF3mputo", "\u2630"], ["presupuesto", "Presupuesto", "$"], ["mas", "M\xE1s", "\u22EF"]];
var MAS = [["proyecto", "Proyecto"], ["cargas", "Cargas y tableros"], ["proteccion", "Cortocircuito y selectividad"], ["vista3d", "Vista 3D (todas las plantas)"], ["catalogo", "Cat\xE1logo y precios"], ["normativa", "Normativa"], ["perfil", "Perfil profesional"], ["informes", "Informes y unifilar"], ["historial", "Historial y respaldo"]];
var S = {
  projects: [],
  p: null,
  tab: "plano",
  sub: null,
  profile: null,
  profileCheck: null,
  manual: "",
  lists: {},
  prof: {},
  sim: [],
  draft: null,
  editing: null,
  active: null,
  routeProps: { conduit: '3/4"', level: "techo" },
  ed: null,
  edView: null,
  floor: FLOOR_BASE,
  edTool: "select",
  edType: "ilum",
  edHist: null,
  sel: null,
  img: null,
  cat: { q: "", c: "" }
};
var uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
var toast = (m) => {
  const t = $("#toast");
  t.textContent = m;
  t.classList.add("toast-visible");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("toast-visible"), 3e3);
};
addEventListener("error", (event) => toast("Error de interfaz: " + String(event.message || "operaci\xF3n inesperada").slice(0, 140)));
addEventListener("unhandledrejection", (event) => toast("Operaci\xF3n no completada: " + String(event.reason?.message || event.reason || "error inesperado").slice(0, 140)));
var put = async (k, x) => {
  try {
    await putSetting(k, x);
  } catch (e) {
    toast("Error de almacenamiento: " + e.message);
  }
};
var persist = async () => {
  try {
    if (S.p) {
      S.p.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await saveProject(S.p);
      S.projects = await listProjects();
    }
  } catch (e) {
    toast("Error de almacenamiento: " + e.message);
  }
};
var pt;
var persistSoon = () => {
  clearTimeout(pt);
  pt = setTimeout(persist, 500);
};
var log = (text2) => {
  S.p.history = S.p.history || [];
  S.p.history.push({ at: (/* @__PURE__ */ new Date()).toISOString(), text: text2 });
  if (S.p.history.length > 300) S.p.history.shift();
};
var opt = (arr, sel) => arr.map(([x, l]) => `<option value="${escapeHTML(x)}"${String(x) === String(sel) ? " selected" : ""}>${escapeHTML(l)}</option>`).join("");
var fld = (id, label, val = "", type = "text", extra = "") => `<div><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${escapeHTML(val)}" ${extra}></div>`;
var filePicker = (id, label, accept) => `<label class="ep-file-picker" for="${id}"><span class="ep-file-action">${label}</span><span class="ep-file-name" data-file-name="${id}">Sin archivo seleccionado</span><input id="${id}" type="file" accept="${accept}" aria-label="${label}"></label>`;
var v = (id) => $("#" + id)?.value ?? "";
var curList = () => {
  const id = priceListId(S.p.zone, S.p.currency);
  return S.lists[id] || (S.lists[id] = newPriceList({ zone: S.p.zone, currency: S.p.currency }));
};
var money = (c) => formatMoney(c, S.p.currency);
var cIndex = (id) => S.p.circuits.findIndex((c) => c.id === id);
var curPlan = () => planOf(S.p, S.floor) || (S.floor = FLOOR_BASE, S.p.plan);
var cName = (id) => S.p.circuits.find((c) => c.id === id)?.name || "\u2014";
var newProject = () => migrateProject({ id: uid(), name: "Proyecto nuevo", client: "", siteAddress: "", zone: "CABA", currency: "ARS", wastePercent: 10, complexity: "mamposteria", margin: 0, tax: 0, discount: 0, extra: 0, circuits: [], points: {}, boards: {}, quotes: [], createdAt: (/* @__PURE__ */ new Date()).toISOString() });
function circuitInput(c) {
  const table = S.profile ? ampacityTableFrom(S.profile, { method: c.method, material: c.material, insulation: c.insulation, loaded: c.loadedConductors }) : parseManualAmpacity(S.manual);
  const rows = c.estR ? table.map((r) => ({ ...r, R: estimateResistanceOhmPerKm(r.section, c.material || "Cu", 70) })) : table;
  const cf = [];
  if (c.Kt) cf.push({ type: "temperature", value: Number(c.Kt) });
  if (c.Kg) cf.push({ type: "grouping", value: Number(c.Kg) });
  const limit = c.dropLimit !== "" && c.dropLimit != null ? Number(c.dropLimit) : dropLimitFrom(S.profile, c.system) ?? void 0;
  const len = c.lengthM === "" || c.lengthM == null ? void 0 : Number(c.lengthM);
  return {
    system: c.system,
    activePowerW: Number(c.activePowerW),
    voltageV: Number(c.voltageV),
    powerFactor: Number(c.powerFactor),
    efficiency: Number(c.efficiency) || 1,
    lengthM: len,
    resistanceOhmPerKm: c.R === "" || c.R == null ? void 0 : Number(c.R),
    reactanceOhmPerKm: c.X === "" || c.X == null ? void 0 : Number(c.X),
    section: c.section ? Number(c.section) : void 0,
    loadedConductors: Number(c.loadedConductors) || 2,
    correctionFactors: cf,
    ampacityTable: rows,
    protectionRatingsA: String(c.protections || "").split(/[,\s;]+/).map(Number).filter((x) => x > 0),
    voltageDropLimitPercent: limit,
    normativeProfile: S.profile || void 0
  };
}
function recalcCircuits() {
  for (const c of S.p.circuits) {
    c.result = calculateCircuit(circuitInput(c));
    if (c.estR) c.result.warnings.push("R estimada por f\xEDsica (\u03C1/S a 70 \xB0C), no por tabla/fabricante");
    if (!S.profile && S.manual) c.result.warnings.push("Ampacidad desde tabla manual del usuario (no verificada)");
    c.suggestions = analyzeCircuit(c, c.result, (c.loads || []).map((l) => getLoad(l.id)).filter(Boolean));
  }
}
function recomputeMaterials() {
  recalcCircuits();
  const r = computeMaterials(S.p, S.p.materials.rules);
  const m = mergeWithManual(S.p.materials.lines, r.lines);
  S.p.materials.lines = m.lines;
  S.p.materials.planHash = r.planHash;
  S.p.materials.pending = r.pending;
  S.p.materials.issues = r.issues;
  S.p.materials.dropped = m.dropped;
  log(`C\xF3mputo recalculado (${m.lines.length} l\xEDneas${m.dropped.length ? `, ${m.dropped.length} ajustes hu\xE9rfanos` : ""})`);
  return r;
}
var matStale = () => S.p.materials.planHash !== planHash(S.p);
var views = {
  plano() {
    const cs = S.p.circuits;
    return `<div class="card"><div class="chips">${floorsOf(S.p).map((f2) => `<button class="chip floor-chip${S.floor === f2.id ? " on" : ""}" data-act="setFloor" data-id="${escapeHTML(f2.id)}">${escapeHTML(f2.name)}</button>`).join("")}<button class="chip" data-act="addFloor">+ Planta</button></div><div class="chips">${cs.map((c, i) => `<button class="chip circuit-chip color-${i % 8}${S.active === c.id ? " on" : ""}" data-act="setActive" data-id="${escapeHTML(c.id)}">C${i + 1} \xB7 ${escapeHTML(c.name.slice(0, 14))}</button>`).join("")}<button class="chip" data-act="goCircuitos">+ Circuito</button></div>
<div id="toolbar" class="tools"></div><div id="tooloptions" class="grid"></div>
<canvas id="cv" class="plan"></canvas>
<div id="selpanel"></div><div id="planinfo"></div></div>`;
  },
  circuitos() {
    const d = S.editing ? S.p.circuits.find((c) => c.id === S.editing) : S.draft || {};
    const g = (k, def = "") => d[k] ?? def;
    return `<div class="card"><h2>${S.editing ? "Editar" : "Nuevo"} circuito</h2><div class="grid">
${fld("c-name", "Nombre", g("name"))}<div><label>Sistema</label><select id="c-sys">${opt([["single", "Monof\xE1sico"], ["three", "Trif\xE1sico"]], g("system", "single"))}</select></div>
${fld("c-P", "Potencia activa W", g("activePowerW"), "number", 'min="0" step="any"')}${fld("c-V", "Tensi\xF3n V (F-N mono / F-F tri)", g("voltageV", 220), "number")}${fld("c-pf", "cos \u03C6", g("powerFactor", 0.9), "number", 'step="0.01"')}${fld("c-eta", "Rendimiento \u03B7", g("efficiency", 1), "number", 'step="0.01"')}
${fld("c-L", "Longitud m (ca\xEDda)", g("lengthM"), "number", 'min="0" step="any"')}${fld("c-n", "Conductores cargados", g("loadedConductors", 2), "number")}${fld("c-sec", "Secci\xF3n fija mm\xB2 (opcional)", g("section"), "number", 'step="0.5"')}
<div><label>Material</label><select id="c-mat">${opt([["Cu", "Cobre"], ["Al", "Aluminio"]], g("material", "Cu"))}</select></div>${fld("c-met", "M\xE9todo instalaci\xF3n (perfil)", g("method"))}${fld("c-ins", "Aislaci\xF3n (perfil)", g("insulation"))}
${fld("c-Kt", "Kt temperatura (de su tabla)", g("Kt"), "number", 'step="0.01"')}${fld("c-Kg", "Kg agrupamiento (de su tabla)", g("Kg"), "number", 'step="0.01"')}${fld("c-prot", "Protecciones disp. A (10,16,20)", g("protections"))}
<div><label>Polos t\xE9rmica</label><select id="c-poles">${opt([[1, "1P"], [2, "2P"], [3, "3P"], [4, "4P"]], g("poles", 1))}</select></div><div><label>Curva</label><select id="c-curve">${opt([["B", "B"], ["C", "C"], ["D", "D"]], g("curve", "C"))}</select></div>
${fld("c-dl", "L\xEDmite ca\xEDda % (de su norma)", g("dropLimit"), "number", 'step="0.1"')}${fld("c-R", "R \u03A9/km (opcional)", g("R"), "number", 'step="0.01"')}${fld("c-X", "X \u03A9/km (opcional)", g("X"), "number", 'step="0.01"')}${fld("c-board", "Tablero", g("board", "TP"))}${fld("c-icu", "Poder de corte Icu kA (ficha)", g("IcuKA"), "number", 'step="0.1"')}${fld("c-i2t", "I\xB2t pasante A\xB2s (ficha)", g("i2t"), "number")}${fld("c-sel", "L\xEDmite selectividad A (fabricante)", g("selLimitA"), "number")}${fld("c-sel-ref", "Referencia exacta: fabricante, modelos y tabla/p\xE1gina", g("selReference"))}</div>
<label class="chk"><input type="checkbox" id="c-estR" ${g("estR") ? "checked" : ""}> R f\xEDsica estimada por secci\xF3n (\u03C1/S a 70 \xB0C) \u2014 estimaci\xF3n, no tabla</label>
<label class="chk"><input type="checkbox" id="c-pe" ${g("includePE", true) ? "checked" : ""}> Incluir conductor de protecci\xF3n (PE) en el c\xF3mputo</label>
<button class="b" data-act="saveCircuit">${S.editing ? "Guardar cambios" : "Agregar"}</button>${S.editing ? '<button class="b s" data-act="cancelEdit">Cancelar</button>' : ""}</div>
<h2>Circuitos (${S.p.circuits.length})</h2>${S.p.circuits.map((c, i) => {
      const r = c.result || { status: "INCOMPLETO", intermediate: {}, formulas: [], checks: [], warnings: [], missing: ["C\xE1lculo pendiente"] };
      const status = ["VALIDADO", "ADVERTENCIA", "NO CONFORME", "INCOMPLETO"].includes(r.status) ? r.status : "INCOMPLETO";
      const i2 = r.intermediate || {};
      const pl = lengthsByCircuitAll(S.p)[c.id];
      return `<div class="card circuit-card color-${i % 8}"><b>C${i + 1} \xB7 ${escapeHTML(c.name)}</b> <span class="st st-${status.replace(/ /g, "_")}">${escapeHTML(status)}</span> <span class="note">tablero ${escapeHTML(c.board || "TP")}</span>
<div class="note">Ib ${i2.Ib != null ? i2.Ib.toFixed(2) : "\u2014"} A \xB7 secci\xF3n ${i2.IzSection ?? "\u2014"} mm\xB2 \xB7 In ${i2.protectionCandidate ?? "\u2014"} A \xB7 \u0394V ${i2.dropPct != null ? i2.dropPct.toFixed(2) + "%" : "\u2014"} \xB7 recorrido en plano ${pl != null ? pl + " m" : "\u2014"}</div>
${(c.suggestions || []).map((s2) => `<div class="sg ${["aviso", "info"].includes(s2.level) ? s2.level : "info"}">${escapeHTML(s2.text)}</div>`).join("")}
<details><summary>F\xF3rmulas, chequeos y advertencias</summary><div class="note">${r.formulas.map(escapeHTML).join("<br>")}</div>${r.checks.map((k) => `<div>${k.ok ? "\u2714" : "\u2718"} ${escapeHTML(k.rule)}: ${escapeHTML(k.got)} (esperado ${escapeHTML(k.expected)})</div>`).join("")}${r.warnings.map((w) => `<div class="warn">\u26A0 ${escapeHTML(w)}</div>`).join("")}${r.missing.length ? `<div class="err">Faltan: ${r.missing.map(escapeHTML).join(", ")}</div>` : ""}</details>
<button class="b s" data-act="editC" data-id="${escapeHTML(c.id)}">Editar</button>${pl != null ? `<button class="b s" data-act="useLen" data-id="${escapeHTML(c.id)}">Usar longitud del plano</button>` : ""}<button class="b d" data-act="delC" data-id="${escapeHTML(c.id)}">Borrar</button></div>`;
    }).join("") || '<p class="note">Sin circuitos.</p>'}`;
  },
  computo() {
    const m = S.p.materials, stale = matStale(), R = m.rules;
    const byR = RUBROS.map((n) => [n, m.lines.filter((l) => l.rubro === n)]).filter((x) => x[1].length);
    return `<div class="card"><h2>C\xF3mputo de materiales</h2>
<div class="kpis"><div><b>${m.lines.length}</b><span>l\xEDneas</span></div><div><b>${m.lines.find((l) => l.sku.startsWith("canio")) ? m.lines.filter((l) => l.sku.startsWith("canio")).reduce((a, l) => a + finalQty(l), 0) : 0} m</b><span>canalizaci\xF3n</span></div><div><b>${m.lines.filter((l) => l.sku.startsWith("cable")).reduce((a, l) => a + finalQty(l), 0)} m</b><span>cable</span></div></div>
${stale ? '<p class="warn">\u26A0 El plano o los circuitos cambiaron desde el \xFAltimo c\xE1lculo. Recalcule (los ajustes manuales se conservan).</p>' : '<p class="note">C\xF3mputo al d\xEDa con el plano.</p>'}
<button class="b" data-act="recompute">Recalcular desde el plano</button>
<details><summary>Reglas configurables (estimaciones)</summary><div class="grid">${fld("ru-wall", "Altura de pared m", R.heights.wallM, "number", 'step="0.05" data-rule="heights.wallM"')}${fld("ru-sw", "Altura interruptor m", R.heights.interruptor, "number", 'step="0.05" data-rule="heights.interruptor"')}${fld("ru-tc", "Altura tomas m", R.heights.tc10, "number", 'step="0.05" data-rule="heights.tc10"')}${fld("ru-res", "Reserva por caja m", R.reservePerBoxM, "number", 'step="0.05" data-rule="reservePerBoxM"')}${fld("ru-fix", "Fijaci\xF3n cada m", R.fixEveryM, "number", 'step="0.1" data-rule="fixEveryM"')}${fld("ru-wc", "Desperdicio ca\xF1os %", R.wasteConduitPercent, "number", 'data-rule="wasteConduitPercent"')}${fld("ru-hm", "Horas por metro", R.hoursPerM, "number", 'step="0.01" data-rule="hoursPerM"')}
<div><label>Complejidad de obra</label><select id="f-cx">${opt(Object.entries(COMPLEXITY).map(([k, x]) => [k, x.label]), S.p.complexity)}</select></div>${fld("f-waste", "Desperdicio cables %", S.p.wastePercent, "number", 'data-pmeta="wastePercent"')}</div>
<p class="note">Los retornos de interruptores se estiman seg\xFAn el modelo geom\xE9trico; puentes, conexiones internas y derivaciones ocultas no se modelan. Alturas y horas son estimaciones editables. Verifique el trazado antes de cerrar el c\xF3mputo.</p></details></div>
${(m.pending || []).map((x) => `<div class="sg">${escapeHTML(x.text)}</div>`).join("")}${(m.issues || []).map((x) => `<div class="sg info">${escapeHTML(x.text)}</div>`).join("")}
${(m.dropped || []).length ? `<div class="sg">Ajustes manuales hu\xE9rfanos (ya no hay c\xF3mputo para ellos): ${m.dropped.map((d) => escapeHTML(d.sku)).join(", ")}</div>` : ""}
${byR.map(([n, ls]) => `<div class="card"><h3>${escapeHTML(n)}</h3><div class="tbl"><table><tr><th>Material</th><th class="r">Calc.</th><th class="r">Desp.</th><th class="r">Ajuste</th><th class="r">Final</th></tr>${ls.map((l) => `<tr><td>${escapeHTML(l.description)}${l.stale ? ' <span class="warn" title="La cantidad calculada cambi\xF3 desde el ajuste">\u26A0</span>' : ""}<details><summary class="note">${l.refs.length} or\xEDgenes</summary>${l.refs.slice(0, 12).map((r) => `<div class="note">${escapeHTML(r.circuitId ? cName(r.circuitId) + " \xB7 " : "")}${escapeHTML(r.basis || "")} \u2192 ${r.qty}</div>`).join("")}</details></td><td class="r">${l.calcQty} ${escapeHTML(l.unit)}</td><td class="r">${l.wastePercent}%</td><td class="r"><input class="q" type="number" step="any" data-ovr="${escapeHTML(l.key)}" value="${l.override ?? ""}" placeholder="\u2014"></td><td class="r"><b>${finalQty(l)}</b></td></tr>`).join("")}</table></div></div>`).join("") || '<p class="note">Sin l\xEDneas. Dibuje recorridos en el Plano y pulse Recalcular.</p>'}`;
  },
  presupuesto() {
    let b, err = "";
    const list = curList();
    try {
      b = buildBudget(S.p, list);
    } catch (e) {
      err = e.message;
    }
    const p = S.p;
    return `<div class="card"><h2>Presupuesto</h2>${err ? `<p class="err">${escapeHTML(err)}</p>` : `
${b.missing.length ? `<p class="warn">Sin precio en cat\xE1logo: ${b.missing.map(escapeHTML).join(", ")} \u2014 c\xE1rguelos en Cat\xE1logo.</p>` : ""}
${matStale() ? '<p class="warn">\u26A0 C\xF3mputo desactualizado respecto del plano.</p>' : ""}
${b.rubros.map((r) => `<h3>${escapeHTML(r.name)} <span class="r2">${money(r.subtotalCents)}</span></h3><div class="tbl"><table>${r.lines.map((l) => `<tr><td>${escapeHTML(l.description)}<div class="note">${escapeHTML(l.origin)}</div></td><td class="r">${l.quantity} ${escapeHTML(l.unit)}</td><td class="r">${money(l.totalCents)}</td></tr>`).join("")}</table></div>`).join("") || '<p class="note">Sin l\xEDneas.</p>'}
<div class="grid">${fld("q-margin", "Margen %", p.margin, "number", 'data-pmeta="margin"')}${fld("q-tax", "Impuesto %", p.tax, "number", 'data-pmeta="tax"')}${fld("q-disc", "Descuento", p.discount, "number", 'data-pmeta="discount"')}${fld("q-extra", "Adicionales", p.extra, "number", 'data-pmeta="extra"')}${fld("q-val", "Vigencia (d\xEDas)", p.validityDays || 15, "number", 'data-pmeta="validityDays"')}</div>
<label>Condiciones comerciales</label><textarea id="q-cond" data-pmeta="conditions">${escapeHTML(p.conditions || "")}</textarea>
<div class="totals"><div>Subtotal<b>${money(b.quote.subtotalCents)}</b></div><div>Margen<b>${money(b.quote.marginCents)}</b></div><div>Impuesto<b>${money(b.quote.taxCents)}</b></div><div class="tot">TOTAL<b>${money(b.quote.totalCents)}</b></div></div>
<button class="b" data-act="issue">Emitir versi\xF3n ${p.quotes.length + 1}</button><button class="b s" data-act="rep" data-k="quote">Ver / imprimir PDF</button>
<p class="note">Orden: subtotal \u2212 descuento + margen + adicionales; impuesto sobre el total. La emisi\xF3n guarda una copia inmutable de l\xEDneas, precios y condiciones. Versiones emitidas: ${p.quotes.length}.</p>`}</div>
<div class="card"><h3>L\xEDnea manual</h3><div class="grid">${fld("m-desc", "Descripci\xF3n")}${fld("m-qty", "Cantidad", 1, "number")}${fld("m-unit", "Unidad", "u")}${fld("m-price", "Precio unitario", "", "number", 'step="0.01"')}<div><label>Rubro</label><select id="m-rubro">${opt(RUBROS.map((r) => [r, r]), "Adicionales")}</select></div></div><button class="b" data-act="addManual">Agregar</button>
${(p.materials.manual || []).map((m) => `<div class="note">${escapeHTML(m.description)} \xB7 ${m.quantity} ${escapeHTML(m.unit)} <button class="b d" data-act="delManual" data-id="${m.id}">\xD7</button></div>`).join("")}</div>`;
  },
  proteccion() {
    const n = S.p.network || {};
    const res = analyzeProtections(S.p, lengthsByCircuitAll(S.p));
    return `<div class="card"><h2>Red y protecci\xF3n general</h2><p class="note">Datos de la distribuidora/medici\xF3n y de las fichas del fabricante. La app NO los inventa: sin ellos el resultado es INCOMPLETO. Nunca llega a VALIDADO.</p>
<div class="grid">${fld("nt-max", "Ik m\xE1x. en el tablero (kA)", n.IkMaxKA ?? "", "number", 'step="0.1" data-net="IkMaxKA"')}${fld("nt-min", "Ik m\xEDn. de la red (kA)", n.IkMinKA ?? "", "number", 'step="0.1" data-net="IkMinKA"')}${fld("nt-in", "In protecci\xF3n general aguas arriba (A)", n.upstream?.In ?? "", "number", 'data-net="upstream.In"')}</div>
<p class="note">Icu, I\xB2t y l\xEDmite de selectividad se cargan por circuito (Circuitos > Editar). Constantes usadas: IEC 60898 (B=5, C=10, D=20 x In) e IEC 60364-4-43 (k del conductor); verifique con su fabricante y reglamento.</p></div>
${res.map((r) => `<div class="card"><b>${escapeHTML(r.name)}</b> <span class="st st-${r.sc.status.replace(/ /g, "_")}">${escapeHTML(r.sc.status)}</span>
${r.sc.checks.map((k) => `<div>${k.ok ? "\u2714" : "\u2718"} ${escapeHTML(k.rule)}: ${escapeHTML(k.got)} (esperado ${escapeHTML(k.expected)})</div>`).join("")}
${r.sc.missing.map((m) => `<div class="sg info">Falta: ${escapeHTML(m)}</div>`).join("")}${r.sc.warnings.map((m) => `<div class="note">\u26A0 ${escapeHTML(m)}</div>`).join("")}
<div class="selectivity-summary"><b>Selectividad:</b> ${escapeHTML(r.sel.status)}</div>${r.sel.notes.map((m) => `<div class="note">${escapeHTML(m)}</div>`).join("")}</div>`).join("") || '<p class="note">Sin circuitos.</p>'}`;
  },
  vista3d() {
    return `<div class="card"><h2>Vista 3D</h2><p class="note">Solo lectura. Arrastre para girar. Muestra todas las plantas, recorridos por circuito (punteado = z\xF3calo) y subidas.</p><canvas id="cv3" class="plan"></canvas><button class="b s" data-act="z3in">+ Zoom</button><button class="b s" data-act="z3out">- Zoom</button></div>`;
  },
  mas() {
    return `<div class="card"><h2>M\xE1s</h2>${MAS.map(([k, l]) => `<button class="b s wide" data-act="sub" data-k="${k}">${l}</button>`).join("")}</div>`;
  },
  proyecto() {
    const p = S.p;
    return `<div class="card"><h2>Proyecto activo</h2><div class="grid">${fld("f-name", "Nombre", p.name)}${fld("f-client", "Cliente", p.client)}${fld("f-site", "Direcci\xF3n de obra", p.siteAddress)}
<div><label>Zona de precios</label><select id="f-zone">${opt(ZONES.map((z) => [z, z]), p.zone)}</select></div><div><label>Moneda</label><select id="f-cur">${opt(CURRENCIES.map((z) => [z, z]), p.currency)}</select></div></div>
<button class="b" data-act="saveMeta">Guardar</button></div>
<div class="card"><h2>Mis proyectos</h2>${S.projects.map((x) => `<div>${escapeHTML(x.name)} <span class="note">${escapeHTML(x.client)}</span> <button class="b s" data-act="open" data-id="${escapeHTML(x.id)}">Abrir</button><button class="b d" data-act="del" data-id="${escapeHTML(x.id)}">Borrar</button></div>`).join("") || '<p class="note">Sin proyectos.</p>'}
<button class="b" data-act="new">Nuevo proyecto</button><button class="b s" data-act="demo">Cargar demostraci\xF3n (DATOS DE PRUEBA)</button></div>`;
  },
  cargas() {
    const tot = sumLoads(S.sim);
    const boards = [...new Set(S.p.circuits.map((c) => c.board || "TP"))].filter((b) => b !== "TP");
    const nodes = [{ id: "pilar" }, { id: "tp", parentId: "pilar", kd: Number(S.p.boards.TP?.kd ?? 1) }];
    for (const b of boards) nodes.push({ id: "b:" + b, parentId: "tp", kd: Number(S.p.boards[b]?.kd ?? 1) });
    for (const c of S.p.circuits) nodes.push({ id: c.id, parentId: (c.board || "TP") === "TP" ? "tp" : "b:" + c.board, loadW: Number(c.activePowerW) || 0, pf: Number(c.powerFactor) || 1 });
    let res;
    try {
      res = propagateLoads(buildTopology(nodes));
    } catch {
      res = /* @__PURE__ */ new Map();
    }
    const row = (id, name) => {
      const r = res.get(id);
      return r ? `<tr><td>${escapeHTML(name)}</td><td class="r">${r.P.toFixed(0)} W</td><td class="r">${r.S.toFixed(0)} VA</td><td class="r">${r.pf.toFixed(2)}</td></tr>` : "";
    };
    return `<div class="card"><h2>Simulador de cargas</h2><p class="note">Valores t\xEDpicos ORIENTATIVOS: verificar con la chapa del artefacto.</p><div class="grid"><div><label>Artefacto</label><select id="s-load">${opt(LOAD_LIBRARY.map((l) => [l.id, `${l.name} \xB7 ${l.P} W`]))}</select></div>${fld("s-qty", "Cantidad", 1, "number")}</div>
<button class="b" data-act="simAdd">Agregar</button><button class="b s" data-act="simClear">Vaciar</button>
<table>${S.sim.map((e) => `<tr><td>${escapeHTML(getLoad(e.id).name)}</td><td class="r">\xD7 ${e.qty}</td></tr>`).join("")}</table>
<p><b>Total ${tot.P.toFixed(0)} W \xB7 ${tot.S.toFixed(0)} VA \xB7 cos\u03C6 ${tot.pf.toFixed(2)}</b>${tot.maxStart >= 3 ? ` <span class="warn">\xB7 arranque \u2248${tot.maxStart}\xD7</span>` : ""}</p><button class="b" data-act="simToCircuit">Crear circuito con estas cargas</button></div>
<div class="card"><h2>Tableros (pilar \u2192 TP \u2192 TS \u2192 circuitos)</h2><div class="grid">${["TP", ...boards].map((b) => fld("kd-" + b, `Simultaneidad ${escapeHTML(b)} (0\u20131)`, S.p.boards[b]?.kd ?? 1, "number", 'step="0.05" data-kd="' + escapeHTML(b) + '"')).join("")}</div>
<div class="tbl"><table><tr><th>Nodo</th><th class="r">P</th><th class="r">S</th><th class="r">cos\u03C6</th></tr>${row("pilar", "Pilar/medidor")}${row("tp", "TP")}${boards.map((b) => row("b:" + b, "TS " + b)).join("")}${S.p.circuits.map((c) => row(c.id, "\u21B3 " + c.name)).join("")}</table></div></div>`;
  },
  catalogo() {
    const list = curList();
    const items = searchItems(list, S.cat.q, S.cat.c);
    return `<div class="card"><h2>Cat\xE1logo \xB7 ${escapeHTML(S.p.zone)} \xB7 ${escapeHTML(S.p.currency)}</h2><p class="note">Sin precios precargados: cargue los suyos. Los de la demostraci\xF3n son FICTICIOS. No se convierte entre monedas.</p>
<div class="grid">${fld("pl-date", "Vigencia desde", list.validFrom, "date")}${fld("pl-labor", "Mano de obra / hora", list.laborRateCentsPerHour / 100 || "", "number", 'step="0.01"')}${fld("cat-q", "Buscar", S.cat.q)}<div><label>Rubro</label><select id="cat-c">${opt([["", "Todos"], ...RUBROS.map((r) => [r, r])], S.cat.c)}</select></div></div>
<button class="b s" data-act="catFill">Agregar c\xF3digos del c\xF3mputo</button>
<div class="tbl"><table><tr><th>C\xF3digo</th><th class="r">Precio</th><th>Act.</th></tr>${items.map(([k, i]) => `<tr><td>${escapeHTML(i.description || k)}<div class="note">${escapeHTML(k)} \xB7 ${escapeHTML(i.unit)} \xB7 ${escapeHTML(i.category)}${i.demo ? ' \xB7 <span class="warn">FICTICIO</span>' : ""}${i.updatedAt ? " \xB7 " + escapeHTML(i.updatedAt) : ""}</div></td><td class="r"><input class="q" type="number" step="0.01" min="0" data-sku="${escapeHTML(k)}" value="${i.priceCents / 100 || ""}" placeholder="0"></td><td><input type="checkbox" data-active="${escapeHTML(k)}" ${i.active !== false ? "checked" : ""}></td></tr>`).join("")}</table></div></div>
<div class="card"><h3>Nuevo material</h3><div class="grid">${fld("n-sku", "C\xF3digo")}${fld("n-desc", "Descripci\xF3n")}${fld("n-unit", "Unidad", "u")}${fld("n-price", "Precio", "", "number", 'step="0.01"')}${fld("n-sup", "Proveedor (opcional)")}</div><button class="b" data-act="catAdd">Agregar</button></div>`;
  },
  normativa() {
    const pc = S.profileCheck;
    return `<div class="card"><h2>Perfil normativo</h2><p class="note">La app no incluye tablas AEA/IRAM. Cargue su perfil JSON (normas adquiridas, uso personal, no redistribuir). Sin perfil <b>verificado</b> nunca llega a VALIDADO.</p>
<p>Perfil: <b>${S.profile ? escapeHTML(S.profile.name) + " v" + escapeHTML(S.profile.version) : "ninguno"}</b> ${pc ? pc.verified ? '<span class="st st-VALIDADO">VERIFICADO</span>' : '<span class="st st-ADVERTENCIA">NO VERIFICADO</span>' : ""}</p>
${pc && pc.errors.length ? `<div class="warn">${pc.errors.slice(0, 8).map(escapeHTML).join("<br>")}</div>` : ""}
${filePicker("n-file", "Cargar perfil JSON", "application/json")}<button class="b s" data-act="tpl">Descargar plantilla</button>${S.profile ? '<button class="b d" data-act="rmProfile">Quitar perfil</button>' : ""}</div>
<div class="card"><h3>Cargar una tabla propia al perfil</h3><p class="note">Copie la tabla desde su norma (adquirida). Una fila por l\xEDnea: <code>secci\xF3n;corriente</code> (ampacity), <code>etiqueta;valor</code> (kt, kg) o <code>tipo de circuito;%</code> (dv_limit). Cada regla exige norma, edici\xF3n y tabla. Queda PENDIENTE hasta que alguien la contraste con el texto oficial.</p>
<div class="grid"><div><label>Tipo</label><select id="w-key">${opt([["ampacity", "Corriente admisible"], ["kt", "Factor temperatura (kt)"], ["kg", "Factor agrupamiento (kg)"], ["dv_limit", "L\xEDmite ca\xEDda %"]])}</select></div>${fld("w-std", "Norma (ej. AEA 90364-7-771)")}${fld("w-ed", "Edici\xF3n")}${fld("w-cl", "Tabla / cl\xE1usula")}${fld("w-met", "M\xE9todo de instalaci\xF3n")}<div><label>Material</label><select id="w-mat">${opt([["Cu", "Cobre"], ["Al", "Aluminio"]])}</select></div>${fld("w-ins", "Aislaci\xF3n (PVC/XLPE)")}${fld("w-load", "Conductores cargados", "", "number")}</div>
<textarea id="w-text" placeholder="1.5;15&#10;2.5;21"></textarea><button class="b" data-act="wizAdd">Agregar al perfil (borrador)</button><button class="b s" data-act="wizVerify">Declarar revisada y verificada</button><p class="note">Reglas cargadas: ${S.profile ? S.profile.rules.length : 0}. Editar el perfil invalida la verificaci\xF3n anterior. La verificaci\xF3n es una declaraci\xF3n suya: la app no puede comprobar la norma.</p></div>
<div class="card"><h2>Tabla manual de ampacidad (sin perfil)</h2><p class="note">Una l\xEDnea por secci\xF3n: <code>2.5:21</code>. Se marca "tabla manual del usuario", nunca verificada.</p><textarea id="n-manual">${escapeHTML(S.manual)}</textarea><button class="b" data-act="saveManual">Guardar tabla</button></div>`;
  },
  perfil() {
    const f2 = S.prof;
    return `<div class="card"><h2>Perfil profesional</h2><p class="note">Se imprime en el membrete del presupuesto y la memoria.</p><div class="grid">${fld("pr-name", "Nombre y apellido", f2.name || "")}${fld("pr-lic", "Matr\xEDcula", f2.license || "")}${fld("pr-co", "Empresa", f2.company || "")}${fld("pr-phone", "Tel\xE9fono", f2.phone || "")}${fld("pr-mail", "Email", f2.email || "")}</div>
<label>Logotipo (PNG/JPG/WebP, m\xE1x. 200 KB)</label>${filePicker("pr-logo", "Elegir imagen", "image/png,image/jpeg,image/webp")}${isSafeLogo(f2.logo) ? `<img class="profile-logo" src="${f2.logo}" alt="logo">` : ""}
<button class="b" data-act="saveProf">Guardar perfil</button></div>`;
  },
  informes() {
    return `<div class="card"><h2>Informes A4 / PDF</h2><p class="note">Imprimir / Guardar PDF abre el di\xE1logo del sistema; elija "Guardar como PDF" en Android.</p>
<button class="b" data-act="rep" data-k="quote">Presupuesto</button><button class="b" data-act="rep" data-k="memory">Memoria t\xE9cnica</button><button class="b" data-act="rep" data-k="unifilar">Unifilar</button>
<button class="b s" data-act="repdl" data-k="quote">Descargar presupuesto .html</button><button class="b s" data-act="svgdl">Descargar unifilar .svg</button></div>
<div class="card"><h3>Vista previa del unifilar</h3><div class="svgbox">${svgUnifilar(S.p)}</div></div>`;
  },
  historial() {
    return `<div class="card"><h2>Respaldo</h2><button class="b" data-act="export">Exportar todo (JSON v${SCHEMA_VERSION})</button>${filePicker("imp-file", "Importar respaldo JSON", "application/json")}<p class="note">Importar valida el archivo, migra versiones anteriores y reemplaza proyectos con igual ID. Los datos viven en este navegador/dispositivo: exporte seguido.</p></div>
<div class="card"><h2>Historial del proyecto</h2>${(S.p.history || []).slice().reverse().slice(0, 60).map((h) => `<div class="note">${escapeHTML(h.at.slice(0, 16).replace("T", " "))} \xB7 ${escapeHTML(h.text)}</div>`).join("") || '<p class="note">Sin eventos.</p>'}</div>`;
  }
};
function render() {
  try {
    $("#tabs").innerHTML = NAV.map(([k, l, i]) => `<button data-tab="${k}" class="${S.tab === k ? "on" : ""}"><span>${i}</span>${l}</button>`).join("");
    $("#ptitle").textContent = S.p ? S.p.name : "";
    if (S.ed) {
      S.edView = S.ed.view;
      S.edHist = S.ed.history;
      S.ed = null;
    }
    const key = S.tab === "mas" && S.sub ? S.sub : S.tab;
    if (!S.p) {
      $("#app").innerHTML = "<p>Cargando\u2026</p>";
      return;
    }
    if (key !== "plano") recalcCircuits();
    $("#app").innerHTML = (S.tab === "mas" && S.sub ? '<button class="b s" data-act="sub" data-k="">\u2039 M\xE1s</button>' : "") + views[key]();
    if (key === "plano") mountEditor();
    if (key === "vista3d") {
      S.v3 = new View3D($("#cv3"), () => S.p);
      new ResizeObserver(() => S.v3.resize()).observe($("#cv3"));
    }
  } catch (error) {
    const app = $("#app");
    if (app) app.innerHTML = `<div class="card" role="alert"><h2>No se pudo mostrar esta secci\xF3n</h2><p>${escapeHTML(error?.message || "Error inesperado de interfaz")}</p><p>El proyecto guardado no se modific\xF3. Vuelva a intentar o cambie de secci\xF3n.</p></div>`;
    toast("No se pudo mostrar la secci\xF3n: " + String(error?.message || error).slice(0, 140));
  }
}
var routeHistory = createRouteHistory({ history: window.history, getRoute: () => ({ tab: S.tab, sub: S.sub }), setRoute: (route) => {
  S.tab = route.tab;
  S.sub = route.sub;
}, render, rootRoute: { tab: "plano", sub: null } });
function navigateRoute(route) {
  const changed = routeHistory.navigate(route);
  if (!changed) render();
  return changed;
}
function mountEditor() {
  recalcCircuits();
  const cv = $("#cv");
  if (!S.active || cIndex(S.active) < 0) S.active = S.p.circuits[0]?.id || null;
  const ed = new PlanEditor(cv, {
    getPlan: () => curPlan(),
    getCircuits: () => S.p.circuits,
    getActive: () => S.active,
    getRouteProps: () => S.routeProps,
    onChange: () => {
      log("Plano modificado");
      persistSoon();
      refreshInfo();
    },
    onSelect: (s2) => {
      S.sel = s2;
      refreshSel();
    },
    toast,
    ask: (m) => prompt(m)
  });
  S.ed = ed;
  if (S.edView) ed.view = S.edView;
  else ed.fit();
  if (S.edHist) ed.history = S.edHist;
  ed.tool = S.edTool;
  ed.elType = S.edType;
  if (S.img) ed.image = S.img;
  new ResizeObserver(() => ed.resize()).observe(cv);
  ed.render();
  refreshTools();
  refreshInfo();
  refreshSel();
}
var TOOLS = [["select", "Elegir"], ["hand", "Mover"], ["room", "Ambiente"], ["element", "Elemento"], ["route", "Recorrido"], ["delete", "Borrar"], ["calib", "Escala"]];
function refreshTools() {
  const ed = S.ed;
  if (!ed) return;
  $("#toolbar").innerHTML = TOOLS.map(([k, l]) => `<button class="tool${S.edTool === k ? " on" : ""}" data-act="tool" data-k="${k}">${l}</button>`).join("") + `<button class="tool" data-act="undo"${ed.history.canUndo ? "" : " disabled"}>\u21B6</button><button class="tool" data-act="redo"${ed.history.canRedo ? "" : " disabled"}>\u21B7</button><button class="tool" data-act="fit">\u2922</button><label class="tool file">Fondo<input type="file" id="p-file" accept="image/*" capture="environment" hidden></label>`;
  $("#tooloptions").innerHTML = S.edTool === "element" ? `<div><label>Tipo de elemento</label><select id="e-type">${opt(Object.entries(ELEMENT_TYPES).map(([k, x]) => [k, x.label]), S.edType)}</select></div>` : S.edTool === "route" ? `<div><label>Ca\xF1o</label><select id="r-conduit">${opt(CONDUITS.map((c) => [c, c]), S.routeProps.conduit)}</select></div><div><label>Nivel</label><select id="r-level">${opt(Object.entries(ROUTE_LEVELS), S.routeProps.level)}</select></div><div class="rbtns"><button class="b" data-act="routeEnd">Terminar</button><button class="b s" data-act="routeUndo">\u21B6 punto</button><button class="b d" data-act="routeCancel">Cancelar</button></div>` : S.edTool === "calib" ? '<p class="note">Cargue un fondo, toque 2 puntos de distancia conocida e indique los metros.</p>' : "";
}
function refreshInfo() {
  const el = $("#planinfo");
  if (!el) return;
  const L = lengthsByCircuitAll(S.p);
  const iss = validatePlan(curPlan(), S.p.circuits.map((c) => c.id));
  el.innerHTML = `<div class="kpis">${S.p.circuits.map((c, i) => `<div class="circuit-color-${i % 8}"><b>${L[c.id] || 0} m</b><span>C${i + 1}</span></div>`).join("")}</div>` + (S.floor !== FLOOR_BASE ? [{ level: "x", text: "__DELFLOOR__" }] : []).concat(iss).slice(0, 7).map((x) => x.text === "__DELFLOOR__" ? '<button class="b d" data-act="delFloor">Eliminar esta planta</button>' : `<div class="sg ${x.level === "error" ? "" : "info"}">${escapeHTML(x.text)}</div>`).join("");
  const hist = S.ed;
  if (hist) {
    $("#toolbar") && refreshTools();
  }
}
var elExtra = (it2) => {
  if (it2.type === "subida") return `<div><label>Planta destino</label><select data-sel="toFloor"><option value="">(elegir)</option>${opt(floorsOf(S.p).filter((f2) => f2.id !== S.floor).map((f2) => [f2.id, f2.name]), it2.toFloor)}</select></div>`;
  if (it2.type === "interruptor") {
    const lamps = curPlan().elements.filter((e) => e.type === "ilum" && e.circuitId === it2.circuitId);
    return `<label>Comanda (retorno de cable)</label>${lamps.map((l) => `<label class="chk"><input type="checkbox" data-ctl="${escapeHTML(l.id)}" ${(it2.controls || []).includes(l.id) ? "checked" : ""}> Boca ${escapeHTML(l.id)} (${l.x.toFixed(1)}; ${l.y.toFixed(1)})</label>`).join("") || '<p class="note">Sin bocas del mismo circuito</p>'}`;
  }
  return "";
};
function refreshSel() {
  const el = $("#selpanel");
  if (!el) return;
  const s2 = S.sel && findById(curPlan(), S.sel.id);
  if (!s2) {
    el.innerHTML = '<p class="note">Toque un elemento, recorrido o ambiente para ver sus propiedades.</p>';
    return;
  }
  const it2 = s2.item, co = S.p.circuits.map((c, i) => [c.id, `C${i + 1} \xB7 ${c.name}`]);
  if (s2.kind === "elements") el.innerHTML = `<div class="card"><b>${escapeHTML(ELEMENT_TYPES[it2.type].label)}</b> <span class="note">${it2.x.toFixed(2)}, ${it2.y.toFixed(2)} m</span>${it2.type !== "tablero" ? `<div><label>Circuito</label><select data-sel="circuit"><option value="">(sin circuito)</option>${opt(co, it2.circuitId)}</select></div>` : ""}${elExtra(it2)}<button class="b d" data-act="delSel">Borrar</button></div>`;
  else if (s2.kind === "routes") el.innerHTML = `<div class="card"><b>Recorrido ${escapeHTML(it2.id)}</b> <span class="note">${routeLengthM(it2).toFixed(2)} m \xB7 ${it2.points.length - 1} tramos</span><div class="grid"><div><label>Circuito</label><select data-sel="circuit"><option value="">(sin circuito)</option>${opt(co, it2.circuitId)}</select></div><div><label>Ca\xF1o</label><select data-sel="conduit">${opt(CONDUITS.map((c) => [c, c]), it2.conduit)}</select></div><div><label>Nivel</label><select data-sel="level">${opt(Object.entries(ROUTE_LEVELS), it2.level)}</select></div></div><button class="b d" data-act="delSel">Borrar</button></div>`;
  else el.innerHTML = `<div class="card"><div class="grid">${fld("rm-name", "Nombre", it2.name, "text", 'data-sel="name"')}${fld("rm-w", "Ancho m", it2.w, "number", 'step="0.05" data-sel="w"')}${fld("rm-h", "Largo m", it2.h, "number", 'step="0.05" data-sel="h"')}</div><button class="b d" data-act="delSel">Borrar</button></div>`;
}
var openDoc = async (html, jobName) => {
  await printReport(html, jobName);
  toast('Se abri\xF3 la impresi\xF3n del sistema. Para crear un PDF, elija "Guardar como PDF".');
};
async function dl(name, text2, type) {
  const result = await exportTextFile({ filename: name, content: text2, mimeType: type, toast });
  if (result?.downloaded) toast("Archivo preparado para descargar desde el navegador.");
  return result;
}
var reportCtx = () => ({ protections: analyzeProtections(S.p, lengthsByCircuitAll(S.p)), professional: S.prof, lengths: lengthsByCircuitAll(S.p), svg: svgUnifilar(S.p) });
var A = {
  setFloor(b) {
    S.floor = b.dataset.id;
    S.edView = null;
    S.edHist = null;
    S.sel = null;
    render();
  },
  async addFloor() {
    const n = prompt("Nombre de la nueva planta", "Planta alta");
    if (n === null) return;
    try {
      const f2 = addFloor(S.p, (n || "").slice(0, 60));
      S.floor = f2.id;
      S.edView = null;
      S.edHist = null;
      log(`Planta agregada: ${f2.name}`);
      await persist();
      render();
    } catch (e) {
      toast(e.message);
    }
  },
  async delFloor() {
    if (S.floor === FLOOR_BASE || !confirm("\xBFEliminar esta planta y todo su plano?")) return;
    S.p.upperFloors = S.p.upperFloors.filter((f2) => f2.id !== S.floor);
    S.floor = FLOOR_BASE;
    S.edView = null;
    S.edHist = null;
    log("Planta eliminada");
    await persist();
    render();
  },
  z3in() {
    S.v3?.zoom(1.2);
  },
  z3out() {
    S.v3?.zoom(1 / 1.2);
  },
  async wizAdd() {
    try {
      const meta = { standard_id: v("w-std"), edition: v("w-ed"), clause_or_table: v("w-cl"), method: v("w-met"), material: v("w-mat"), insulation: v("w-ins"), loaded: v("w-load") };
      const rules = buildRules({ key: v("w-key"), text: v("w-text"), meta, existingIds: new Set((S.profile?.rules || []).map((r) => r.id)) });
      const p = addRulesToProfile(S.profile, rules);
      if (!p.jurisdiction) p.jurisdiction = "AR";
      S.profile = p;
      S.profileCheck = validateProfile(p);
      await put("profile", p);
      toast(`${rules.length} reglas agregadas (pendientes de verificaci\xF3n)`);
      render();
    } catch (e) {
      toast(e.message);
    }
  },
  async wizVerify() {
    if (!S.profile) return toast("No hay perfil");
    const who = prompt("Qui\xE9n contrast\xF3 las tablas con el texto oficial (nombre y matr\xEDcula)? Esto es una declaraci\xF3n suya.");
    if (who === null) return;
    try {
      S.profile = markVerified(S.profile, who);
      S.profileCheck = validateProfile(S.profile);
      await put("profile", S.profile);
      log("Perfil normativo declarado verificado por " + who.slice(0, 60));
      await persist();
      toast("Perfil marcado como verificado");
      render();
    } catch (e) {
      toast(e.message);
    }
  },
  setActive(b) {
    S.active = b.dataset.id;
    render();
  },
  goCircuitos() {
    navigateRoute({ tab: "circuitos", sub: null });
  },
  tool(b) {
    S.edTool = b.dataset.k;
    S.ed.setTool(S.edTool);
    refreshTools();
  },
  undo() {
    S.ed.undo();
    refreshTools();
  },
  redo() {
    S.ed.redo();
    refreshTools();
  },
  fit() {
    S.ed.fit();
  },
  routeEnd() {
    S.ed.finishRoute();
  },
  routeUndo() {
    S.ed.undoRoutePoint();
  },
  routeCancel() {
    S.ed.cancelRoute();
  },
  delSel() {
    S.ed.deleteSelected();
    refreshTools();
  },
  sub(b) {
    navigateRoute({ tab: "mas", sub: b.dataset.k || null });
  },
  async saveMeta() {
    const p = S.p;
    p.name = v("f-name").slice(0, 200);
    p.client = v("f-client").slice(0, 200);
    p.siteAddress = v("f-site").slice(0, 300);
    p.zone = v("f-zone");
    p.currency = v("f-cur");
    log("Datos del proyecto actualizados");
    await persist();
    toast("Guardado");
    render();
  },
  async new() {
    S.p = newProject();
    S.edView = null;
    S.edHist = null;
    await persist();
    navigateRoute({ tab: "plano", sub: null });
  },
  async demo() {
    const p = buildDemoProject();
    S.p = p;
    recalcCircuits();
    const r = computeMaterials(p);
    p.materials.lines = mergeWithManual([], r.lines).lines;
    p.materials.planHash = r.planHash;
    p.materials.pending = r.pending;
    p.materials.issues = r.issues;
    const l = demoPriceList(r.lines);
    S.lists[l.id] = l;
    await put("lists", S.lists);
    S.edView = null;
    S.edHist = null;
    S.active = "c1";
    await persist();
    toast("Demostraci\xF3n cargada: DATOS DE PRUEBA");
    navigateRoute({ tab: "plano", sub: null });
  },
  open(b) {
    const x = S.projects.find((y) => y.id === b.dataset.id);
    if (x) {
      S.p = x;
      S.edView = null;
      S.edHist = null;
      navigateRoute({ tab: "plano", sub: null });
    }
  },
  async del(b) {
    if (!confirm("\xBFBorrar proyecto? No se puede deshacer.")) return;
    await deleteProject(b.dataset.id);
    S.projects = await listProjects();
    if (S.p.id === b.dataset.id) {
      S.p = S.projects[0] ? migrateProject(S.projects[0]) : newProject();
      await persist();
    }
    render();
  },
  async saveCircuit() {
    const old = S.editing ? S.p.circuits.find((c2) => c2.id === S.editing) : null;
    const c = { id: S.editing || uid(), name: (v("c-name") || "Circuito").slice(0, 120), system: v("c-sys"), activePowerW: v("c-P"), voltageV: v("c-V"), powerFactor: v("c-pf"), efficiency: v("c-eta"), lengthM: v("c-L"), loadedConductors: v("c-n"), section: v("c-sec"), material: v("c-mat"), method: v("c-met"), insulation: v("c-ins"), Kt: v("c-Kt"), Kg: v("c-Kg"), protections: v("c-prot"), poles: Number(v("c-poles")) || 1, curve: v("c-curve"), dropLimit: v("c-dl"), R: v("c-R"), X: v("c-X"), board: (v("c-board") || "TP").slice(0, 40), estR: $("#c-estR").checked, includePE: $("#c-pe").checked, loads: S.draft?.loads || old?.loads || [], conductors: old?.conductors, IcuKA: v("c-icu"), i2t: v("c-i2t"), selLimitA: v("c-sel"), selReference: v("c-sel-ref").slice(0, 500) };
    const i = S.p.circuits.findIndex((x) => x.id === c.id);
    i >= 0 ? S.p.circuits[i] = c : S.p.circuits.push(c);
    log(`Circuito ${c.name} ${i >= 0 ? "editado" : "creado"}`);
    S.active = S.active || c.id;
    S.editing = null;
    S.draft = null;
    await persist();
    render();
  },
  editC(b) {
    S.editing = b.dataset.id;
    render();
  },
  cancelEdit() {
    S.editing = null;
    render();
  },
  async delC(b) {
    if (!confirm("\xBFBorrar circuito? Se desvincula del plano.")) return;
    const id = b.dataset.id;
    S.p.circuits = S.p.circuits.filter((c) => c.id !== id);
    S.p.plan.elements.forEach((e) => {
      if (e.circuitId === id) e.circuitId = null;
    });
    S.p.plan.routes.forEach((r) => {
      if (r.circuitId === id) r.circuitId = null;
    });
    log("Circuito borrado");
    await persist();
    render();
  },
  async useLen(b) {
    const L = lengthsByCircuitAll(S.p)[b.dataset.id];
    const c = S.p.circuits.find((x) => x.id === b.dataset.id);
    c.lengthM = String(L);
    log("Longitud de ca\xEDda tomada del plano (suma de recorridos: conservadora)");
    await persist();
    toast(`Longitud ${L} m (suma de recorridos; revise si hay ramales)`);
    render();
  },
  simAdd() {
    S.sim.push({ id: v("s-load"), qty: Math.max(1, Number(v("s-qty")) || 1) });
    render();
  },
  simClear() {
    S.sim = [];
    render();
  },
  simToCircuit() {
    const t = sumLoads(S.sim);
    if (!(t.P > 0)) return toast("Agregue cargas");
    S.draft = { name: "Circuito " + (S.p.circuits.length + 1), activePowerW: Math.round(t.P), powerFactor: +t.pf.toFixed(2), loads: S.sim.map((x) => ({ ...x })) };
    navigateRoute({ tab: "circuitos", sub: null });
  },
  async recompute() {
    recomputeMaterials();
    await persist();
    toast("C\xF3mputo recalculado");
    render();
  },
  async issue() {
    try {
      const l = curList();
      const b = buildBudget(S.p, l);
      if (b.missing.length && !confirm(`Hay ${b.missing.length} \xEDtems sin precio. \xBFEmitir igual?`)) return;
      if (matStale() && !confirm("El c\xF3mputo est\xE1 desactualizado respecto del plano. \xBFEmitir igual?")) return;
      S.p.quotes.push(snapshotQuote(S.p, l, S.prof));
      log(`Presupuesto versi\xF3n ${S.p.quotes.length} emitido`);
      await persist();
      toast("Versi\xF3n emitida");
    } catch (e) {
      toast(e.message);
    }
    render();
  },
  async addManual() {
    const d = v("m-desc").trim();
    if (!d) return toast("Falta descripci\xF3n");
    S.p.materials.manual.push({ id: uid(), description: d.slice(0, 200), quantity: Number(v("m-qty")) || 0, unit: v("m-unit") || "u", price: Number(v("m-price")) || 0, rubro: v("m-rubro") });
    log("L\xEDnea manual agregada");
    await persist();
    render();
  },
  async delManual(b) {
    S.p.materials.manual = S.p.materials.manual.filter((m) => m.id !== b.dataset.id);
    await persist();
    render();
  },
  async catFill() {
    ensureSkus(curList(), S.p.materials.lines);
    await put("lists", S.lists);
    render();
  },
  async catAdd() {
    try {
      const sku = v("n-sku").trim();
      upsertItem(curList(), sku, { description: v("n-desc").slice(0, 200), unit: v("n-unit") || "u", priceCents: Math.round(Number(v("n-price")) * 100) || 0, supplier: v("n-sup").slice(0, 120) });
      await put("lists", S.lists);
      render();
    } catch (e) {
      toast(e.message);
    }
  },
  tpl() {
    return dl("plantilla-perfil.json", JSON.stringify(PROFILE_TEMPLATE, null, 2), "application/json");
  },
  async rmProfile() {
    S.profile = null;
    S.profileCheck = null;
    await put("profile", null);
    render();
  },
  async saveManual() {
    S.manual = v("n-manual").slice(0, 5e3);
    await put("manual", S.manual);
    toast("Guardada");
    render();
  },
  async saveProf() {
    S.prof = { ...S.prof, name: v("pr-name").slice(0, 120), license: v("pr-lic").slice(0, 60), company: v("pr-co").slice(0, 120), phone: v("pr-phone").slice(0, 40), email: v("pr-mail").slice(0, 120) };
    await put("prof", S.prof);
    toast("Perfil guardado");
  },
  rep(b) {
    return openDoc(buildReportDocument(S.p, b.dataset.k, S.profile || {}, reportCtx(), location.origin), `${S.p.name} - ${b.dataset.k}`);
  },
  repdl(b) {
    return dl(`${S.p.name}-${b.dataset.k}.html`, buildReportDocument(S.p, b.dataset.k, S.profile || {}, reportCtx(), location.origin, true), "text/html");
  },
  svgdl() {
    return dl(`${S.p.name}-unifilar.svg`, svgUnifilar(S.p), "image/svg+xml");
  },
  async export() {
    return dl("electropro-respaldo.json", JSON.stringify({ ...await exportAll(), schemaVersion: SCHEMA_VERSION }, null, 1), "application/json");
  }
};
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab]");
  if (t) {
    navigateRoute({ tab: t.dataset.tab, sub: null });
    return;
  }
  const b = e.target.closest("[data-act]");
  if (b && !b.disabled && A[b.dataset.act]) Promise.resolve().then(() => A[b.dataset.act](b)).catch((error) => toast("Acci\xF3n no completada: " + String(error?.message || error).slice(0, 160)));
});
var setPath = (o, path, val) => {
  const ks = path.split(".");
  for (const k of ks) if (["__proto__", "constructor", "prototype"].includes(k)) return;
  let c = o;
  ks.slice(0, -1).forEach((k) => c = c[k]);
  c[ks.at(-1)] = val;
};
document.addEventListener("change", async (e) => {
  const t = e.target, p = S.p;
  if (t.type === "file") {
    const name = t.closest(".ep-file-picker")?.querySelector(".ep-file-name");
    if (name && t.files?.[0]) name.textContent = t.files[0].name;
  }
  if (!p) return;
  if (t.dataset.rule) {
    setPath(p.materials.rules, t.dataset.rule, Number(t.value) || 0);
    await persist();
    render();
  } else if (t.dataset.pmeta) {
    const k = t.dataset.pmeta;
    p[k] = t.type === "number" ? Number(t.value) || 0 : t.value.slice(0, 2e3);
    await persist();
    render();
  } else if (t.id === "f-cx") {
    p.complexity = t.value;
    await persist();
    render();
  } else if (t.dataset.ovr) {
    const l = p.materials.lines.find((x) => x.key === t.dataset.ovr);
    if (l) {
      l.override = t.value === "" ? null : Math.max(0, Number(t.value) || 0);
      l.stale = false;
      log(`Ajuste manual en ${l.sku}`);
      await persist();
      render();
    }
  } else if (t.dataset.sku) {
    try {
      upsertItem(curList(), t.dataset.sku, { priceCents: Math.round(Number(t.value) * 100) || 0, demo: false });
      await put("lists", S.lists);
    } catch (x) {
      toast(x.message);
    }
  } else if (t.dataset.active) {
    setActive(curList(), t.dataset.active, t.checked);
    await put("lists", S.lists);
  } else if (t.id === "pl-date") {
    curList().validFrom = t.value;
    await put("lists", S.lists);
  } else if (t.id === "pl-labor") {
    curList().laborRateCentsPerHour = Math.round(Number(t.value) * 100) || 0;
    await put("lists", S.lists);
  } else if (t.id === "cat-q") {
    S.cat.q = t.value;
    render();
  } else if (t.id === "cat-c") {
    S.cat.c = t.value;
    render();
  } else if (t.dataset.kd) {
    p.boards[t.dataset.kd] = { kd: Math.min(1, Math.max(0, Number(t.value) || 1)) };
    await persist();
    render();
  } else if (t.id === "e-type") {
    S.edType = t.value;
    S.ed.elType = t.value;
  } else if (t.id === "r-conduit") S.routeProps.conduit = t.value;
  else if (t.id === "r-level") S.routeProps.level = t.value;
  else if (t.dataset.net) {
    p.network = p.network || {};
    const ks = t.dataset.net.split(".");
    let o = p.network;
    for (const k of ks.slice(0, -1)) {
      if (["__proto__", "constructor", "prototype"].includes(k)) return;
      o = o[k] = o[k] || {};
    }
    o[ks.at(-1)] = t.value === "" ? "" : Math.max(0, Number(t.value) || 0);
    await persist();
    render();
  } else if (t.dataset.ctl && S.sel) {
    const id = t.dataset.ctl, on = t.checked;
    S.ed.update((pl) => {
      const f2 = findById(pl, S.sel.id);
      if (!f2) return;
      const set = new Set(f2.item.controls || []);
      on ? set.add(id) : set.delete(id);
      f2.item.controls = [...set];
    });
    refreshSel();
  } else if (t.dataset.sel && S.sel) {
    const k = t.dataset.sel;
    S.ed.update((pl) => {
      const f2 = findById(pl, S.sel.id);
      if (!f2) return;
      const it2 = f2.item;
      if (k === "circuit") it2.circuitId = t.value || null;
      else if (k === "toFloor") it2.toFloor = t.value || null;
      else if (k === "conduit") it2.conduit = t.value;
      else if (k === "level") it2.level = t.value;
      else if (k === "name") it2.name = t.value.slice(0, 80);
      else if (k === "w" || k === "h") {
        const n = Number(t.value);
        if (n >= 0.3 && n <= 200) it2[k] = n;
      }
    });
    refreshSel();
  } else if (t.id === "p-file" && t.files[0]) {
    const f2 = t.files[0];
    if (f2.size > 15e6) return toast("Imagen demasiado grande (m\xE1x. 15 MB)");
    if (!["image/png", "image/jpeg", "image/webp"].includes(f2.type)) return toast("Formato no admitido; use PNG, JPEG o WebP");
    const im = new Image();
    const url = URL.createObjectURL(f2);
    im.onload = () => {
      URL.revokeObjectURL(url);
      const w = im.naturalWidth, h = im.naturalHeight;
      if (!w || !h || w * h > 5e7) return toast("Imagen inv\xE1lida o superior a 50 megap\xEDxeles");
      const scale = Math.min(1, Math.sqrt(16e6 / (w * h)), 8192 / w, 8192 / h);
      if (scale < 1) {
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(w * scale));
        canvas.height = Math.max(1, Math.floor(h * scale));
        canvas.getContext("2d")?.drawImage(im, 0, 0, canvas.width, canvas.height);
        S.img = canvas;
      } else S.img = im;
      S.ed.setImage(S.img);
      toast('Fondo cargado localmente (no se guarda). Use "Escala" para calibrarlo');
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      toast("Imagen inv\xE1lida");
    };
    im.src = url;
  } else if (t.id === "pr-logo" && t.files[0]) {
    const f2 = t.files[0];
    if (f2.size > 2e5) return toast("Logo mayor a 200 KB");
    const rd = new FileReader();
    rd.onload = async () => {
      if (!isSafeLogo(rd.result)) return toast("Formato de logo no permitido");
      S.prof.logo = rd.result;
      await put("prof", S.prof);
      render();
    };
    rd.readAsDataURL(f2);
  } else if (t.id === "n-file" && t.files[0]) {
    if (t.files[0].size > 5e6) return toast("Archivo demasiado grande");
    try {
      const j = JSON.parse(await t.files[0].text());
      S.profileCheck = validateProfile(j);
      if (S.profileCheck.ok) {
        S.profile = j;
        await put("profile", j);
        toast("Perfil cargado");
      } else toast("Perfil con errores");
    } catch {
      toast("JSON inv\xE1lido");
    }
    render();
  } else if (t.id === "imp-file" && t.files[0]) {
    if (t.files[0].size > MAX_IMPORT_BYTES2) return toast("El respaldo supera el l\xEDmite de 10 MiB");
    try {
      const parsed = JSON.parse(await t.files[0].text());
      const legacy = parsed?.schema === "electropro-export/v1";
      const data = normalizeImportPayload(parsed);
      if (!confirm(`Importar ${data.projects.length} proyecto(s)? Reemplaza los que tengan igual ID.${legacy ? "\n\nEl formato v1 se migrar\xE1 y quedar\xE1 sin perfil normativo verificado. Revise las tablas y los c\xE1lculos antes de usar." : ""}`)) return;
      const c = await importAll(data);
      S.projects = await listProjects();
      toast(c + " proyectos importados" + (legacy ? " \xB7 revise perfil, tablas y c\xE1lculos migrados" : ""));
      render();
    } catch (x) {
      toast("Error: " + x.message);
    }
  }
});
(async function init() {
  const st = $("#status");
  const upd = () => st.textContent = navigator.onLine ? "online" : "offline";
  upd();
  addEventListener("online", upd);
  addEventListener("offline", upd);
  const notices = [];
  try {
    const raw = await listProjects(), valid = [];
    let migrated = 0, rejected = 0, migrationFailures = 0;
    for (const item of raw) {
      try {
        const project = migrateProject(item), errors = validateProject2(project);
        if (errors.length) {
          rejected++;
          continue;
        }
        valid.push(project);
        if (item.schemaVersion < SCHEMA_VERSION || item.plan?.v !== 3) {
          try {
            await saveProject(project);
            migrated++;
          } catch {
            migrationFailures++;
          }
        }
      } catch {
        rejected++;
      }
    }
    S.projects = valid;
    if (migrated) notices.push(`${migrated} proyecto(s) migrado(s); revise perfiles, tablas y c\xE1lculos antes de usar.`);
    if (migrationFailures) notices.push(`${migrationFailures} proyecto(s) se abrieron sin guardar la migraci\xF3n; los originales siguen en IndexedDB.`);
    if (rejected) notices.push(`${rejected} proyecto(s) inv\xE1lidos no se cargaron; siguen en IndexedDB.`);
    const storedProf = await getSetting("prof") || {}, storedProfile = await getSetting("profile") || null;
    if (storedProfile && isLegacyProfessionalProfile(storedProfile)) {
      S.prof = Object.keys(storedProf).length ? storedProf : mapLegacyProfessionalProfile(storedProfile);
      S.profile = null;
      S.profileCheck = null;
      try {
        if (!Object.keys(storedProf).length) await putSetting("prof", S.prof);
        await putSetting("profile", null);
        notices.push("Perfil profesional migrado; el perfil normativo queda pendiente de revisi\xF3n.");
      } catch {
        notices.push("Perfil profesional convertido en memoria; el original permanece guardado hasta que pueda persistirse.");
      }
    } else {
      S.prof = storedProf;
      const check = storedProfile ? validateProfile(storedProfile) : null;
      if (check?.ok) {
        S.profile = storedProfile;
        S.profileCheck = check;
      } else if (storedProfile) {
        S.profile = null;
        S.profileCheck = check;
        notices.push("Perfil normativo local no v\xE1lido; desactivado hasta corregirlo.");
      }
    }
    if (!isSafeLogo(S.prof.logo)) delete S.prof.logo;
    S.manual = await getSetting("manual") || "";
    S.lists = await getSetting("lists") || {};
  } catch (e) {
    toast("Almacenamiento no disponible: " + e.message);
  }
  if (notices.length) toast(notices.join(" "));
  S.p = S.projects[0] || newProject();
  if (!S.projects.length) await persist();
  routeHistory.init();
  render();
  installAndroidBackButton({ routeBack: () => routeHistory.back(), toast }).catch((error) => toast("No se pudo activar Atr\xE1s de Android: " + String(error?.message || error).slice(0, 140)));
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
  });
})();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    clearTimeout(pt);
    void persist();
  }
});
addEventListener("pagehide", () => {
  clearTimeout(pt);
  void persist();
});
