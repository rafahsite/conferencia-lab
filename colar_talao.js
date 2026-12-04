(async () => {
    try {
        let texto = "";
        try {
            texto = await navigator.clipboard.readText();
        } catch (err) {}

        if (!texto || !texto.includes("TALAO_OTICA_LIDER")) {
            texto = prompt("Cole aqui o texto copiado do Talão:");
            if (!texto) return;
        }

        const dados = JSON.parse(texto);
        if (dados.origem !== "TALAO_OTICA_LIDER") return alert("⚠️ Copie um talão primeiro!");

        const ehHorus = location.hostname.toLowerCase().includes("grupoacert") || location.hostname.toLowerCase().includes("horus");
        const esperar = (ms) => new Promise(r => setTimeout(r, ms));
        const preencher = (id, val, disp = true) => {
            const el = document.getElementById(id);
            if (!el || !val) return;
            el.dispatchEvent(new Event("focus", { bubbles: true }));
            el.value = val;
            if (disp) {
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
            }
            el.dispatchEvent(new Event("blur", { bubbles: true }));
        };

        preencher("autorizou", dados.solicitante);
        preencher("oc", dados.os);
        preencher("longeEsfericoOD", dados.od.esf);
        preencher("longeCilindricoOD", dados.od.cil);
        preencher("longeEixoOD", dados.od.eixo);
        preencher("adicaoOD", dados.od.adi);
        preencher("dnpOD", dados.od.dnp, false);
        preencher("alturaOD", dados.od.alt, false);

        preencher("longeEsfericoOE", dados.oe.esf);
        preencher("longeCilindricoOE", dados.oe.cil);
        preencher("longeEixoOE", dados.oe.eixo);
        preencher("adicaoOE", dados.oe.adi);
        preencher("dnpOE", dados.oe.dnp, false);
        preencher("alturaOE", dados.oe.alt, false);

        if (dados.codWeb) {
            const cWeb = String(dados.codWeb).split("-").map(c => c.trim()).filter(Boolean);
            const cOD = cWeb[0] || "";
            const cOE = cWeb.length > 1 ? cWeb[1] : cOD;
            if (cOD) preencher("codigoOD", cOD);
            if (cOE) {
                await esperar(ehHorus ? 400 : 250);
                preencher("codigoOE", cOE);
            }
        }

        const btnInc = document.querySelector("a.BtnEnviarArquivo") || Array.from(document.querySelectorAll("a")).find(e => e.textContent.trim().toUpperCase().includes("INCLUIR/ATUALIZAR PRODUTO"));
        if (btnInc) {
            btnInc.click();
            await esperar(ehHorus ? 500 : 350);
        }
        if (dados.base) {
            const pBase = String(dados.base).split("-").map(b => parseFloat(b.replace(",", ".").trim())).filter(n => !isNaN(n) && n > 0);
            if (pBase.length > 0) {
                const bOD = pBase[0];
                const bOE = pBase.length > 1 ? pBase[1] : bOD;
                const appBase = async (idIn, idDL, idTr, bDes) => {
                    const inB = document.getElementById(idIn), dL = document.getElementById(idDL), tr = document.getElementById(idTr);
                    if (!inB || !dL || isNaN(bDes)) return;
                    const ler = () => Array.from(dL.querySelectorAll("div,span,li,p,a,option")).map(el => {
                        if (el.children.length > 0) return null;
                        const txt = (el.textContent || el.value || "").trim();
                        if (!/^\d+([.,]\d+)?$/.test(txt)) return null;
                        const num = parseFloat(txt.replace(",", "."));
                        return (!isNaN(num) && num > 0) ? { el, txt, num } : null;
                    }).filter(Boolean);
                    let ops = ler();
                    for (let t = 0; t < 10 && ops.length === 0; t++) {
                        inB.focus();
                        inB.dispatchEvent(new Event("focus", { bubbles: true }));
                        if (tr) { tr.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); tr.click(); }
                        await esperar(120);
                        ops = ler();
                    }
                    let bEsc = bDes, itAlvo = null;
                    if (ops.length > 0) {
                        ops.sort((a, b) => a.num - b.num);
                        itAlvo = ops.find(o => o.num >= bDes - 0.001) || ops[ops.length - 1];
                        bEsc = itAlvo.num;
                    }
                    const vFmt = bEsc.toFixed(2).replace(".", ",");
                    if (itAlvo && itAlvo.el) {
                        itAlvo.el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                        itAlvo.el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                        if (typeof itAlvo.el.click === "function") itAlvo.el.click();
                        await esperar(120);
                    }
                    inB.focus();
                    inB.value = vFmt;
                    inB.dispatchEvent(new Event("input", { bubbles: true }));
                    inB.dispatchEvent(new Event("change", { bubbles: true }));
                    inB.blur();
                    inB.dispatchEvent(new Event("blur", { bubbles: true }));
                };
                await appBase("BaseOD", "DataList_BaseOD", "TriggerDataList_BaseOD", bOD);
                await appBase("BaseOE", "DataList_BaseOE", "TriggerDataList_BaseOE", bOE);
            }
        }

        if (dados.arquivoVCA && dados.arquivoVCA.conteudo) {
            const inps = Array.from(document.querySelectorAll('input[type="file"]'));
            const inpVCA = inps.find(i => (i.id && i.id.toLowerCase().includes("leitura")) || (i.name && i.name.toLowerCase().includes("leitura")) || (i.accept && (i.accept.includes("vca") || i.accept.includes("oma")))) || inps[0];
            if (inpVCA) {
                const arq = new File([dados.arquivoVCA.conteudo], dados.arquivoVCA.nome || "traced.vca", { type: "text/plain" });
                const dt = new DataTransfer();
                dt.items.add(arq);
                inpVCA.files = dt.files;
                inpVCA.dispatchEvent(new Event("change", { bubbles: true }));
            }
        } else if (dados.formaArmacao) {
            const nMod = Number(dados.formaArmacao);
            if (!ehHorus && nMod >= 13 && nMod <= 21) {
                const imgM = document.querySelector(`.DivModeloArmacao.modelo_${nMod} img.Imagem`) || document.querySelector(`img.Imagem[onclick*="selecionarModelo(${nMod})"]`);
                if (imgM) {
                    imgM.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                    imgM.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                    imgM.click();
                }
            } else if (ehHorus && nMod >= 1 && nMod <= 6) {
                const imgA = document.querySelector(`.modelo_${nMod} img.Imagem`) || document.querySelector(`img[onclick*="selecionarModelo(${nMod})"]`) || Array.from(document.querySelectorAll(".DivModeloArmacao img.Imagem"))[nMod - 1];
                if (imgA) {
                    imgA.scrollIntoView({ block: "center" });
                    imgA.click();
                    if (typeof window.selecionarModelo === "function") window.selecionarModelo(nMod);
                    await esperar(400);
                }
            }
        }
        if (!ehHorus) {
            const selBraslab = async (aba, lista) => {
                const cods = Array.isArray(lista) ? lista.filter(Boolean) : (lista ? [lista] : []);
                if (cods.length === 0) return;
                let svg = null;
                for (let t = 0; t < 20; t++) {
                    if (aba.includes("TRATAMENTO")) { const r = document.querySelector("rect.b3237caa-e4c2-48b7-b586-a500ad7c1440"); if (r) svg = r.closest("svg"); }
                    else if (aba.includes("COLORAÇÃO")) { const p = document.querySelector("path.a2d83eae-812f-4330-8010-4f3a205c3946"); if (p) svg = p.closest("svg"); }
                    else if (aba.includes("OUTROS")) { const p = document.querySelector("path.b72f2b9a-5a71-4e08-abbe-1a9fb681dbff"); if (p) svg = p.closest("svg"); }
                    if (!svg) {
                        const tx = Array.from(document.querySelectorAll("div,span,p,a,label,button")).find(e => e.children.length === 0 && e.getBoundingClientRect().width > 0 && (e.textContent || "").trim().toUpperCase().includes(aba));
                        if (tx) svg = tx.parentElement?.querySelector("svg") || tx.parentElement?.parentElement?.querySelector("svg") || tx;
                    }
                    if (svg && svg.getBoundingClientRect().width > 0) break;
                    svg = null;
                    await esperar(120);
                }
                if (!svg) return;
                svg.scrollIntoView({ block: "center" });
                await esperar(120);
                const rA = svg.getBoundingClientRect();
                svg.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: rA.left + rA.width / 2, clientY: rA.top + rA.height / 2 }));
                for (const cS of cods) {
                    let ln = null;
                    for (let t = 0; t < 25; t++) {
                        await esperar(120);
                        ln = Array.from(document.querySelectorAll("tr")).find(tr => {
                            if (tr.getBoundingClientRect().width === 0) return false;
                            const th = (tr.querySelector("th,td")?.innerText || "").trim();
                            return th === cS || th.replace(/^0+/, "") === cS.replace(/^0+/, "");
                        });
                        if (ln) break;
                    }
                    if (ln) {
                        ln.scrollIntoView({ block: "center" });
                        await esperar(90);
                        const cel = ln.querySelector("td[id$='_Products']") || ln.lastElementChild;
                        const sM = cel?.querySelector("svg") || cel;
                        if (sM) {
                            const rM = sM.getBoundingClientRect();
                            sM.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: rM.left + rM.width / 2, clientY: rM.top + rM.height / 2 }));
                            await esperar(350);
                        }
                    }
                }
                await esperar(120);
                const tit = Array.from(document.querySelectorAll("h1,h2,h3,h4,span,p,div")).find(e => e.children.length === 0 && e.getBoundingClientRect().width > 0 && (e.textContent || "").trim().toUpperCase().includes("SERVIÇOS /"));
                if (tit) {
                    const rT = tit.getBoundingClientRect();
                    const box = tit.parentElement?.parentElement || tit.parentElement || document;
                    const cX = Array.from(box.querySelectorAll("a,button,span,div,img,svg,i")).filter(e => {
                        if (e === tit || e.contains(tit)) return false;
                        const r = e.getBoundingClientRect();
                        return r.width >= 6 && r.width <= 55 && r.height >= 6 && r.height <= 55 && r.left > rT.right && Math.abs(r.top - rT.top) < 40;
                    });
                    cX.sort((a, b) => (a.getBoundingClientRect().width * a.getBoundingClientRect().height) - (b.getBoundingClientRect().width * b.getBoundingClientRect().height));
                    if (cX[0]) {
                        const rX = cX[0].getBoundingClientRect();
                        cX[0].dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: rX.left + rX.width / 2, clientY: rX.top + rX.height / 2 }));
                        if (typeof cX[0].click === "function") cX[0].click();
                        await esperar(120);
                    }
                }
            };
            if (dados.codTratamento) await selBraslab("TRATAMENTO", [dados.codTratamento]);
            const lCorB = (dados.codigosColoracao && dados.codigosColoracao.length > 0) ? dados.codigosColoracao : (dados.codColoracao ? [dados.codColoracao] : []);
            if (lCorB.length > 0) await selBraslab("COLORAÇÃO", lCorB);
            const lOut = [];
            if (dados.corte) lOut.push("000818");
            if (dados.pronta) lOut.push("000825");
            if (dados.surfacada) lOut.push("000824");
            if (dados.codigosServicosMontagem && dados.codigosServicosMontagem.length > 0) {
                [...dados.codigosServicosMontagem].sort((a, b) => a === "000818" ? -1 : b === "000818" ? 1 : a === "000824" ? -1 : b === "000824" ? 1 : 0).forEach(c => { if (!lOut.includes(c)) lOut.push(c); });
            }
            if (lOut.length > 0) await selBraslab("OUTROS", lOut);
        } else {
            const addHorus = async (tH, cods) => {
                const cL = (cods || []).map(c => String(c).trim()).filter(Boolean);
                if (cL.length === 0) return;
                const clkAdd = async (cod) => {
                    const cSZ = cod.replace(/^0+/, "");
                    let dA = Array.from(document.querySelectorAll(`[id^="tab_${cod}_"][id$="_Add"],[id^="tab_${cSZ}_"][id$="_Add"],.IncluirSvg[onclick*="'${cod}'"],.IncluirSvg[onclick*="'${cSZ}'"]`)).find(e => e.offsetParent !== null);
                    if (!dA) {
                        const ln = Array.from(document.querySelectorAll("table tr")).find(tr => tr.offsetParent !== null && ((tr.querySelector("td,th")?.textContent || "").trim() === cod || (tr.querySelector("td,th")?.textContent || "").trim().replace(/^0+/, "") === cSZ));
                        if (ln) dA = ln.lastElementChild?.querySelector(".IncluirSvg,[onclick],svg,a,button") || ln.lastElementChild;
                    }
                    if (dA && dA.offsetParent !== null) {
                        dA.scrollIntoView({ block: "center" });
                        (dA.closest(".IncluirSvg,[onclick]") || dA).click();
                        await esperar(180);
                        return true;
                    }
                    return false;
                };
                const fMod = async () => {
                    Array.from(document.querySelectorAll("#close_servicos,a.CloseModal,.CloseModal")).filter(e => e.offsetParent !== null || e.getBoundingClientRect().width > 0).forEach(lk => {
                        const sX = lk.querySelector("svg") || lk, rX = lk.querySelector("rect") || sX;
                        [rX, sX, lk].forEach(a => a.dispatchEvent(new MouseEvent("click", { bubbles: true })));
                        if (typeof lk.click === "function") lk.click();
                    });
                    document.querySelectorAll(".ModalServicoEscolhido,.ModalTratamentos,.ModalMontagem,.ModalColoracao,.ModalArmacao,.ModalOutros").forEach(b => { b.classList.add("HideDiv"); b.classList.remove("Show_Modal", "show"); });
                    document.querySelectorAll(".modal-backdrop").forEach(e => e.remove());
                    document.querySelectorAll(".OverlayModal,.Show_OverlayModal,.Show_Modal,.Modal").forEach(e => e.classList.remove("Show_OverlayModal", "Show_Modal", "show", "in"));
                    document.body.classList.remove("NoScroll", "modal-open");
                    document.body.style.overflow = "";
                };
                const pend = [];
                for (const c of cL) if (!await clkAdd(c)) pend.push(c);
                if (pend.length > 0) {
                    await fMod();
                    await esperar(350);
                    const gat = Array.from(document.querySelectorAll(`[onclick*="buscarServicos('${tH}'"]`)).find(e => e.offsetParent !== null && !e.closest(".cloned"));
                    if (gat) gat.click();
                    else if (typeof window.buscarServicos === "function") window.buscarServicos(tH, false);
                    const pC = pend[0], pSZ = pC.replace(/^0+/, "");
                    for (let t = 0; t < 22; t++) {
                        await esperar(180);
                        if (Array.from(document.querySelectorAll("table tr")).some(tr => tr.offsetParent !== null && ((tr.querySelector("td,th")?.textContent || "").trim() === pC || (tr.querySelector("td,th")?.textContent || "").trim().replace(/^0+/, "") === pSZ))) break;
                    }
                    await esperar(200);
                    for (const c of pend) await clkAdd(c);
                }
                await fMod();
            };
            if (dados.codTratamento) await addHorus("T", [dados.codTratamento]);
            const lCorH = (dados.codigosColoracao && dados.codigosColoracao.length > 0) ? dados.codigosColoracao : (dados.codColoracao ? [dados.codColoracao] : []);
            if (lCorH.length > 0) await addHorus("C", lCorH);
            const lMontH = [];
            if (dados.tipoArmacao) lMontH.push((String(dados.tipoArmacao) === "5" || String(dados.tipoArmacao) === "8") ? "101" : "100");
            if (dados.codigosServicosMontagem) dados.codigosServicosMontagem.forEach(c => { if (c !== "000818" && c !== "000824" && c !== "000825") lMontH.push(c); });
            const uMont = [...new Set(lMontH.map(c => String(c).trim()).filter(Boolean))];
            if (uMont.length > 0) await addHorus("M", uMont);
        }
        const temVCA = Boolean(dados.arquivoVCA && dados.arquivoVCA.conteudo);
        if (!temVCA && dados.medidas) {
            preencher("mva", dados.medidas.v, false);
            preencher("mha", dados.medidas.h, false);
            preencher("dma", dados.medidas.m, false);
            preencher("ponte", dados.medidas.p, false);
        }

        if (dados.tipoArmacao) {
            const sArm = document.getElementById("armacao");
            if (sArm) {
                const mp = ehHorus ? { "1": "ACETATO", "2": "METAL", "3": "NYLON", "4": "METAL", "5": "PARAFUSO", "8": "PARAFUSO", "10": "ACETATO" } : { "1": "ZILO", "2": "METAL", "3": "FIO DE NYLON", "4": "FIO DE AÇO", "5": "BALGRIFF", "6": "SEGURANÇA", "8": "PINO DUP/TAMBOR", "10": "OPTYL" };
                const nEsp = mp[String(dados.tipoArmacao)] || "";
                const op = Array.from(sArm.options).find(o => o.value === String(dados.tipoArmacao) || o.text.trim().toUpperCase() === nEsp || (ehHorus && o.text.trim().toUpperCase().includes(nEsp)));
                if (op) {
                    sArm.value = op.value;
                    if (ehHorus) {
                        sArm.dispatchEvent(new Event("change", { bubbles: true }));
                        if (window.jQuery) window.jQuery(sArm).val(op.value).trigger("change");
                    }
                    const vArm = document.getElementById("select2-armacao-container");
                    if (vArm) { vArm.textContent = op.text; vArm.title = op.text; }
                }
            }
        }

        if (dados.armacaoClipon) {
            const vCl = dados.armacaoClipon === "sim" ? "S" : "N";
            const rCl = document.querySelector(`input[name="Radio_Clipon"][value="${vCl}"]`);
            if (rCl) rCl.click();
        }

        const btnCalc = document.querySelector("a.BtnArmacaoCalc") || document.querySelector('a[onclick*="apirestCalculardiametro"]') || Array.from(document.querySelectorAll("a,button")).find(e => e.textContent.trim().toUpperCase() === "CALCULAR");
        if (btnCalc && btnCalc.getBoundingClientRect().width > 0) {
            await esperar(250);
            btnCalc.click();
            await esperar(300);
        }

        if (ehHorus && (dados.refAro || dados.corAro || dados.grifeAro || dados.condicaoAro)) {
            const chkM = document.getElementById("Mostra_InfoArmacao");
            if (chkM && !chkM.checked) {
                const lb = document.querySelector('label[for="Mostra_InfoArmacao"]');
                lb ? lb.click() : chkM.click();
                await esperar(400);
            }
            const inRef = document.getElementById("referencia") || document.querySelector("input[id*='referencia' i]");
            if (inRef && dados.refAro) preencher(inRef.id, dados.refAro, true);
            const inGr = document.getElementById("marca") || document.getElementById("grife") || document.querySelector("input[id*='marca' i],input[id*='grife' i]");
            if (inGr && dados.grifeAro) preencher(inGr.id, dados.grifeAro, false);
            const sel2H = (elS, txA) => {
                if (!elS || !txA) return;
                const alv = String(txA).trim().toUpperCase();
                const op = Array.from(elS.options || []).find(o => o.text.trim().toUpperCase() === alv || o.text.trim().toUpperCase().includes(alv));
                if (op) {
                    elS.value = op.value;
                    elS.dispatchEvent(new Event("change", { bubbles: true }));
                    if (window.jQuery) window.jQuery(elS).val(op.value).trigger("change");
                    const vS = document.getElementById(`select2-${elS.id}-container`);
                    if (vS) { vS.textContent = op.text; vS.title = op.text; }
                }
            };
            const sCor = document.getElementById("cor") || document.querySelector("select[id*='cor' i]");
            if (sCor && dados.corAro) {
                const aC = String(dados.corAro).trim().toUpperCase();
                for (let t = 0; t < 15; t++) {
                    if (Array.from(sCor.options || []).some(o => o.text.trim().toUpperCase().includes(aC))) break;
                    await esperar(300);
                }
                sel2H(sCor, dados.corAro);
                const hC = document.getElementById("corSelecionado");
                if (hC) hC.value = sCor.value;
                if (typeof window.corEscolhida === "function") window.corEscolhida();
                sCor.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            }
            if (dados.condicaoAro) {
                const aCd = String(dados.condicaoAro).trim().toUpperCase();
                const tB = aCd === "USO" ? ["USO", "EM USO", "USADO"] : [aCd];
                const sSit = document.getElementById("situacao") || document.querySelector("select[id*='situacao' i],select[id*='condicao' i]") || Array.from(document.querySelectorAll("select")).find(s => Array.from(s.options || []).some(o => o.text.trim().toUpperCase() === "NOVO"));
                if (sSit) {
                    const opC = Array.from(sSit.options || []).find(o => tB.some(t => o.text.trim().toUpperCase().includes(t)));
                    if (opC) sel2H(sSit, opC.text);
                }
            }
        }

        const dPOD = dados.od?.dnpPerto || "", dPOE = dados.oe?.dnpPerto || "";
        if ((dados.medidas && (dados.medidas.dv || dados.medidas.ap || dados.medidas.af)) || dPOD || dPOE) {
            const pRec = (el, val, int = false) => {
                if (!el || !val) return;
                let vL = String(val).trim();
                vL = int ? vL.replace(",", ".").split(".")[0].replace(/\D/g, "") : vL.replace(".", ",");
                el.focus();
                el.dispatchEvent(new Event("focus", { bubbles: true }));
                el.value = vL;
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
                el.blur();
                el.dispatchEvent(new Event("blur", { bubbles: true }));
            };
            for (let t = 0; t < 16; t++) {
                const eT = document.getElementById("DistanciaVerticeOD");
                if (eT && eT.getBoundingClientRect().width > 0) break;
                await esperar(250);
            }
            if (dados.medidas) {
                pRec(document.getElementById("DistanciaVerticeOD"), dados.medidas.dv, false);
                pRec(document.getElementById("DistanciaVerticeOE"), dados.medidas.dv, false);
                pRec(document.getElementById("AnguloPantoscopico"), dados.medidas.ap, false);
                pRec(document.getElementById("AnguloPanoramico"), dados.medidas.af, true);
            }
            const fmtDec = (v) => {
                if (!v) return "";
                const n = parseFloat(String(v).replace(",", ".").trim());
                return isNaN(n) ? String(v).replace(".", ",") : n.toFixed(2).replace(".", ",");
            };
            pRec(document.getElementById("DnpPerto_OD"), fmtDec(dPOD), false);
            pRec(document.getElementById("DnpPerto_OE"), fmtDec(dPOE), false);
        }

        preencher("paciente", dados.cliente, false);
        preencher("medico", dados.medico, false);
        preencher("crm", dados.crm, false);

        const txObs = ehHorus ? dados.observacoesModelo : (dados.observacoesModelo || dados.condicoesAro || "");
        if (txObs) {
            if (!ehHorus) {
                const chkO = document.getElementById("obsCiente");
                if (chkO && !chkO.checked) {
                    chkO.click();
                    chkO.dispatchEvent(new Event("change", { bubbles: true }));
                }
            }
            preencher("mensagem", txObs, !ehHorus);
        }

        if (dados.codParticipante) {
            const inP = document.getElementById("itemComplementoReceita-codigo[]");
            if (inP) {
                inP.focus();
                inP.value = String(dados.codParticipante).replace(/\D/g, "");
                inP.dispatchEvent(new Event("input", { bubbles: true }));
                inP.dispatchEvent(new Event("change", { bubbles: true }));
                inP.blur();
                inP.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
            }
        }

        if (!ehHorus) {
            const chkD = document.getElementById("linhaDiferente");
            if (chkD && chkD.getBoundingClientRect().width > 0 && !chkD.checked) {
                chkD.click();
                chkD.checked = true;
                chkD.dispatchEvent(new Event("change", { bubbles: true }));
            }
        }

        window.scrollTo({ top: 0, behavior: "smooth" });
        alert("✅ Pedido preenchido com sucesso!");
    } catch (e) {
        alert("❌ Erro ou nenhum talão copiado. Clique em 'Copiar Braslab' no sistema antes.");
    }
})();
