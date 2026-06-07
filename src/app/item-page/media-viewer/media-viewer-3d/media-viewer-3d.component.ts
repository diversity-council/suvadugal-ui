import { isPlatformBrowser, NgIf } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { MediaViewerItem } from '../../../core/shared/media-viewer-item.model';

/**
 * Renders GLB/GLTF bitstreams in the item media viewer.
 */
@Component({
  selector: 'ds-base-media-viewer-3d',
  templateUrl: './media-viewer-3d.component.html',
  styleUrls: ['./media-viewer-3d.component.scss'],
  imports: [
    NgIf,
  ],
  standalone: true,
})
export class MediaViewer3dComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() media: MediaViewerItem;

  @ViewChild('viewer', { static: true }) viewer: ElementRef<HTMLDivElement>;

  @ViewChild('canvasContainer', { static: true }) canvasContainer: ElementRef<HTMLDivElement>;

  brightness = 1;

  enablePan = true;

  enableRotate = true;

  isLoading = false;

  isFullscreen = false;

  errorMessage: string;

  private ambientLight: THREE.AmbientLight;

  private animationFrameId: number;

  private camera: THREE.PerspectiveCamera;

  private controls: OrbitControls;

  private currentModel: THREE.Object3D;

  private directionalLight: THREE.DirectionalLight;

  private initialCameraPosition: THREE.Vector3;

  private initialControlsTarget: THREE.Vector3;

  private mixer: THREE.AnimationMixer;

  private readonly clock = new THREE.Clock();

  private renderer: THREE.WebGLRenderer;

  private scene: THREE.Scene;

  private viewInitialized = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: object,
  ) {
  }

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    if (this.isBrowser()) {
      this.initScene();
      this.loadModel();
      this.animate();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.media && this.viewInitialized && this.isBrowser()) {
      this.loadModel();
    }
  }

  ngOnDestroy(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.disposeCurrentModel();
    this.controls?.dispose();
    this.renderer?.dispose();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.resizeRenderer();
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange(): void {
    if (!this.isBrowser()) {
      return;
    }

    this.isFullscreen = document.fullscreenElement === this.viewer?.nativeElement;
    setTimeout(() => this.resizeRenderer());
  }

  onBrightnessChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.brightness = Number(input.value);
    this.updateBrightness();
  }

  resetView(): void {
    if (!this.camera || !this.controls || !this.initialCameraPosition || !this.initialControlsTarget) {
      return;
    }

    this.camera.position.copy(this.initialCameraPosition);
    this.controls.target.copy(this.initialControlsTarget);
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  toggleFullscreen(): void {
    if (!this.isBrowser() || !this.viewer) {
      return;
    }

    if (document.fullscreenElement === this.viewer.nativeElement) {
      document.exitFullscreen();
    } else {
      this.viewer.nativeElement.requestFullscreen();
    }
  }

  togglePan(): void {
    this.enablePan = !this.enablePan;
    if (this.controls) {
      this.controls.enablePan = this.enablePan;
    }
  }

  toggleRotate(): void {
    this.enableRotate = !this.enableRotate;
    if (this.controls) {
      this.controls.enableRotate = this.enableRotate;
    }
  }

  zoomIn(): void {
    this.zoom(0.8);
  }

  zoomOut(): void {
    this.zoom(1.25);
  }

  private animate = (): void => {
    this.animationFrameId = requestAnimationFrame(this.animate);
    this.mixer?.update(this.clock.getDelta());
    this.controls?.update();
    this.renderer?.render(this.scene, this.camera);
  };

  private disposeCurrentModel(): void {
    if (!this.currentModel) {
      return;
    }

    this.scene?.remove(this.currentModel);
    this.currentModel.traverse((object: THREE.Object3D) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      this.disposeMaterial(mesh.material);
    });
    this.currentModel = undefined;
    this.mixer = undefined;
  }

  private disposeMaterial(material: THREE.Material | THREE.Material[]): void {
    if (!material) {
      return;
    }

    if (Array.isArray(material)) {
      material.forEach((entry: THREE.Material) => entry.dispose());
    } else {
      material.dispose();
    }
  }

  private fitCameraToModel(model: THREE.Object3D): void {
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z) || 1;
    const fitDistance = maxDimension / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));

    this.controls.target.copy(center);
    this.camera.position.set(center.x, center.y + (maxDimension * 0.25), center.z + (fitDistance * 1.6));
    this.camera.near = Math.max(fitDistance / 100, 0.01);
    this.camera.far = fitDistance * 100;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.initialCameraPosition = this.camera.position.clone();
    this.initialControlsTarget = this.controls.target.clone();
  }

  private getModelUrl(): string {
    return this.media?.bitstream?._links?.content?.href;
  }

  private initScene(): void {
    const container = this.canvasContainer.nativeElement;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf7f8fa);

    this.camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      1000,
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.resizeRenderer();
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;

    this.ambientLight = new THREE.AmbientLight(0xffffff, 1.8);
    this.scene.add(this.ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    this.directionalLight.position.set(4, 6, 8);
    this.scene.add(this.directionalLight);
    this.updateBrightness();
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private loadModel(): void {
    const modelUrl = this.getModelUrl();
    if (!this.scene || !modelUrl) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = undefined;
    this.disposeCurrentModel();

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        this.currentModel = gltf.scene;
        this.scene.add(this.currentModel);
        if (gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(this.currentModel);
          gltf.animations.forEach((clip: THREE.AnimationClip) => this.mixer.clipAction(clip).play());
        }
        this.fitCameraToModel(this.currentModel);
        this.isLoading = false;
      },
      undefined,
      () => {
        this.isLoading = false;
        this.errorMessage = 'Unable to load 3D model.';
      },
    );
  }

  private resizeRenderer(): void {
    if (!this.isBrowser() || !this.renderer || !this.camera || !this.canvasContainer) {
      return;
    }

    const container = this.canvasContainer.nativeElement;
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  }

  private updateBrightness(): void {
    if (this.ambientLight) {
      this.ambientLight.intensity = 1.8 * this.brightness;
    }
    if (this.directionalLight) {
      this.directionalLight.intensity = 2 * this.brightness;
    }
  }

  private zoom(distanceMultiplier: number): void {
    if (!this.camera || !this.controls) {
      return;
    }

    const offset = this.camera.position.clone().sub(this.controls.target);
    const distance = offset.length();
    const nextDistance = THREE.MathUtils.clamp(distance * distanceMultiplier, 0.05, 100000);

    this.camera.position.copy(
      this.controls.target.clone().add(offset.normalize().multiplyScalar(nextDistance)),
    );
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }
}
