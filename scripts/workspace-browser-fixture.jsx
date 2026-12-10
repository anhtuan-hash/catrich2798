import React,{useEffect} from 'react';
import useDashboardHeroGeometry from '../src/features/hue-editorial/useDashboardHeroGeometry.js';
import {installMorphingHeroes} from '../src/features/hue-editorial/morphingHeroRuntime.mjs';
import '../src/features/hue-editorial/dashboard-hero-geometry.css';
import '../src/features/hue-editorial/morphing-hero.css';
import {createRoot} from 'react-dom/client';
import WorkspaceStudio from '../src/features/workspace/WorkspaceStudio.jsx';
import {readAll,scopeFor,separateDriveScope,commitRecords,claimDriveBinding,finalizeDocumentUpload,mergeLocalSnapshot,resolveConflict,forgetRecord} from '../src/features/workspace/core.js';
import {readOfficeFields,patchOfficeCopy} from '../src/features/workspace/officeCopy.js';
import JSZip from 'jszip';
const root=createRoot(document.getElementById('workspace-fixture'));
function Shell({id}){
 useDashboardHeroGeometry();
 useEffect(()=>installMorphingHeroes(),[]);
 return <div id="root"><div className="app-shell" data-route="workspace"><main id="bes-main-content"><div className="bqa-content-safe-frame"><WorkspaceStudio key={id} currentUser={{id,approved:true,role:'admin'}} language="vi"/></div></main></div></div>;
}
const render=id=>root.render(<Shell id={id}/>);
window.workspaceFixture={render,readAll,scopeFor,separateDriveScope,commitRecords,claimDriveBinding,finalizeDocumentUpload,mergeLocalSnapshot,resolveConflict,forgetRecord,readOfficeFields,patchOfficeCopy,JSZip};
render('browser-test-a');
