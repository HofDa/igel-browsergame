/**
 * Custom slim Phaser 4 entry point for IGEL & STONEY + Year-1 Classic.
 * Excludes Matter.js physics, Phaser Sound (custom Web Audio used), Filters API, Curves,
 * Actions, 30+ unused GameObjects (BitmapText, Blitter, DOMElement, Video, Rope, Mesh2D,
 * Noise*, NineSlice, Shader, PointLight, SpriteGPULayer, Lights, etc.), and 25+ unused
 * Loader FileTypes while preserving 100% of APIs used across Year 1, Year 2, Editor & Labs.
 */

var CONST = require('phaser/src/const');
var Extend = require('phaser/src/utils/object/Extend');
var DefaultPlugins = require('phaser/src/plugins/DefaultPlugins');

// Remove unused LightsPlugin & Sound from default scene/global plugins
DefaultPlugins.Global = DefaultPlugins.Global.filter(function (k) { return k !== 'sound'; });
DefaultPlugins.DefaultScene = DefaultPlugins.DefaultScene.filter(function (k) { return k !== 'LightsPlugin'; });

// Register only the Loader FileTypes actually used by the game (Image, JSON, AtlasJSON, SpriteSheet, Aseprite)
var LoaderCONST = require('phaser/src/loader/const');
var Loader = Extend(false, {
  Events: require('phaser/src/loader/events'),
  FileTypes: {
    AsepriteFile: require('phaser/src/loader/filetypes/AsepriteFile'),
    AtlasJSONFile: require('phaser/src/loader/filetypes/AtlasJSONFile'),
    ImageFile: require('phaser/src/loader/filetypes/ImageFile'),
    JSONFile: require('phaser/src/loader/filetypes/JSONFile'),
    SpriteSheetFile: require('phaser/src/loader/filetypes/SpriteSheetFile')
  },
  File: require('phaser/src/loader/File'),
  FileTypesManager: require('phaser/src/loader/FileTypesManager'),
  GetURL: require('phaser/src/loader/GetURL'),
  LoaderPlugin: require('phaser/src/loader/LoaderPlugin'),
  MergeXHRSettings: require('phaser/src/loader/MergeXHRSettings'),
  MultiFile: require('phaser/src/loader/MultiFile'),
  XHRLoader: require('phaser/src/loader/XHRLoader'),
  XHRSettings: require('phaser/src/loader/XHRSettings')
}, LoaderCONST);

// Register only the GameObjects actually instantiated across Year 1, Year 2, Editor & Test Labs
var GameObjects = {
  Events: require('phaser/src/gameobjects/events'),
  DisplayList: require('phaser/src/gameobjects/DisplayList'),
  GameObjectCreator: require('phaser/src/gameobjects/GameObjectCreator'),
  GameObjectFactory: require('phaser/src/gameobjects/GameObjectFactory'),
  UpdateList: require('phaser/src/gameobjects/UpdateList'),
  Components: require('phaser/src/gameobjects/components'),
  GetCalcMatrix: require('phaser/src/gameobjects/GetCalcMatrix'),
  BuildGameObject: require('phaser/src/gameobjects/BuildGameObject'),
  BuildGameObjectAnimation: require('phaser/src/gameobjects/BuildGameObjectAnimation'),
  GameObject: require('phaser/src/gameobjects/GameObject'),

  Container: require('phaser/src/gameobjects/container/Container'),
  Graphics: require('phaser/src/gameobjects/graphics/Graphics'),
  Group: require('phaser/src/gameobjects/group/Group'),
  Image: require('phaser/src/gameobjects/image/Image'),
  Particles: require('phaser/src/gameobjects/particles'),
  Sprite: require('phaser/src/gameobjects/sprite/Sprite'),
  Text: require('phaser/src/gameobjects/text/Text'),
  GetTextSize: require('phaser/src/gameobjects/text/GetTextSize'),
  MeasureText: require('phaser/src/gameobjects/text/MeasureText'),
  TextStyle: require('phaser/src/gameobjects/text/TextStyle'),
  Zone: require('phaser/src/gameobjects/zone/Zone'),

  Shape: require('phaser/src/gameobjects/shape/Shape'),
  Arc: require('phaser/src/gameobjects/shape/arc/Arc'),
  Ellipse: require('phaser/src/gameobjects/shape/ellipse/Ellipse'),
  Rectangle: require('phaser/src/gameobjects/shape/rectangle/Rectangle'),

  Factories: {
    Container: require('phaser/src/gameobjects/container/ContainerFactory'),
    Graphics: require('phaser/src/gameobjects/graphics/GraphicsFactory'),
    Group: require('phaser/src/gameobjects/group/GroupFactory'),
    Image: require('phaser/src/gameobjects/image/ImageFactory'),
    Particles: require('phaser/src/gameobjects/particles/ParticleEmitterFactory'),
    Sprite: require('phaser/src/gameobjects/sprite/SpriteFactory'),
    Text: require('phaser/src/gameobjects/text/TextFactory'),
    Zone: require('phaser/src/gameobjects/zone/ZoneFactory'),
    Arc: require('phaser/src/gameobjects/shape/arc/ArcFactory'),
    Ellipse: require('phaser/src/gameobjects/shape/ellipse/EllipseFactory'),
    Rectangle: require('phaser/src/gameobjects/shape/rectangle/RectangleFactory')
  },

  Creators: {
    Container: require('phaser/src/gameobjects/container/ContainerCreator'),
    Graphics: require('phaser/src/gameobjects/graphics/GraphicsCreator'),
    Group: require('phaser/src/gameobjects/group/GroupCreator'),
    Image: require('phaser/src/gameobjects/image/ImageCreator'),
    Particles: require('phaser/src/gameobjects/particles/ParticleEmitterCreator'),
    Sprite: require('phaser/src/gameobjects/sprite/SpriteCreator'),
    Text: require('phaser/src/gameobjects/text/TextCreator'),
    Zone: require('phaser/src/gameobjects/zone/ZoneCreator')
  }
};

var Phaser = {
  Animations: require('phaser/src/animations'),
  BlendModes: require('phaser/src/renderer/BlendModes'),
  Cache: require('phaser/src/cache'),
  Cameras: require('phaser/src/cameras'),
  Core: require('phaser/src/core'),
  Class: require('phaser/src/utils/Class'),
  Data: require('phaser/src/data'),
  Display: require('phaser/src/display'),
  DOM: require('phaser/src/dom'),
  Events: require('phaser/src/events'),
  Game: require('phaser/src/core/Game'),
  GameObjects: GameObjects,
  Geom: require('phaser/src/geom'),
  Input: require('phaser/src/input'),
  Loader: Loader,
  Math: require('phaser/src/math'),
  Physics: {
    Arcade: require('phaser/src/physics/arcade')
  },
  Plugins: require('phaser/src/plugins'),
  Renderer: require('phaser/src/renderer'),
  Scale: require('phaser/src/scale'),
  ScaleModes: require('phaser/src/renderer/ScaleModes'),
  Scene: require('phaser/src/scene/Scene'),
  Scenes: require('phaser/src/scene'),
  Structs: require('phaser/src/structs'),
  Textures: require('phaser/src/textures'),
  Tilemaps: require('phaser/src/tilemaps'),
  Time: require('phaser/src/time'),
  TintModes: require('phaser/src/renderer/TintModes'),
  Tweens: require('phaser/src/tweens'),
  Utils: require('phaser/src/utils')
};

Phaser = Extend(false, Phaser, CONST);

module.exports = Phaser;
if (typeof globalThis !== 'undefined') globalThis.Phaser = Phaser;
