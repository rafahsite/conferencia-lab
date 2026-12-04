(async () => {
    try {
        let texto = "";
        try {
            texto = await navigator.clipboard.readText();
        } catch (err) {}

        // Plano B sem cortar textos grandes (.VCA): cria uma caixa invisível e dispara o comando colar
        if (!texto || !texto.includes("TALAO_OTICA_LIDER")) {
            const auxPaste = document.createElement("textarea");
            auxPaste.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;";
            document.body.appendChild(auxPaste);
            auxPaste.focus();
            document.execCommand("paste");
            texto = auxPaste.value;
            document.body.removeChild(auxPaste);
        }

        // Plano C (apenas se o navegador bloquear o paste automático): abre janela grande que não corta o .VCA
        if (!texto || !texto.includes("TALAO_OTICA_LIDER")) {
            texto = await new Promise((resolve) => {
                const overlay = document.createElement("div");
                overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:9999999;display:flex;align-items:center;justify-content:center;padding:15px;";
                overlay.innerHTML = `
                    <div style="background:#fff;padding:18px;border-radius:10px;width:100%;max-width:400px;font-family:sans-serif;">
                        <div style="font-weight:bold;font-size:15px;margin-bottom:8px;color:#1a252f;">📋 Colar Dados do Talão</div>
                        <textarea id="txtColaTalaoMobile" placeholder="Toque aqui, segure e clique em Colar..." style="width:100%;height:110px;padding:8px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;font-size:12px;"></textarea>
                        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;">
                            <button id="btnCancColaMob" style="background:#6c757d;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:bold;">Cancelar</button>
                            <button id="btnOkColaMob" style="background:#28a745;color:#fff;border:none;padding:8px 20px;border-radius:6px;font-weight:bold;">Preencher</button>
                        </div>
                    </div>
                `;
                document.body.appendChild(overlay);
                const area = document.getElementById("txtColaTalaoMobile");
                area.focus();
                document.getElementById("btnCancColaMob").onclick = () => { overlay.remove(); resolve(""); };
                document.getElementById("btnOkColaMob").onclick = () => { const v = area.value; overlay.remove(); resolve(v); };
            });
            if (!texto) return;
        }

        const dados = JSON.parse(texto);

        if (dados.origem !== "TALAO_OTICA_LIDER") return alert("⚠️ Copie um talão primeiro!");

        const ehHorus = location.hostname.toLowerCase().includes("grupoacert") || location.hostname.toLowerCase().includes("horus");
        const esperar = (ms) => new Promise(r => setTimeout(r, ms));

        const abrirAbaMobile = async (nomeAba) => {
            const alvo = nomeAba.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const abas = Array.from(document.querySelectorAll("a, button, li, span, div")).filter(el => {
                if (el.children.length > 0) return false;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0 || r.top > 350) return false;
                const txt = (el.textContent || "").trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return txt === alvo;
            });
            if (abas.length > 0) {
                const elAba = abas[0].closest("a, button, li") || abas[0];
                elAba.click();
                await esperar(250);
            }
        };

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

        await abrirAbaMobile("Pedido");
        preencher("autorizou", dados.solicitante);
        preencher("oc", dados.os);

        await abrirAbaMobile("Receita");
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

        const btnInc = document.querySelector("a.BtnEnviarArquivo") || Array.from(document.querySelectorAll("a, button")).find(e => e.textContent.trim().toUpperCase().includes("INCLUIR/ATUALIZAR PRODUTO"));
        if (btnInc) {
            btnInc.click();
            await esperar(ehHorus ? 650 : 500);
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

        await abrirAbaMobile("Armação");

        if (dados.arquivoVCA && dados.arquivoVCA.conteudo) {
            const inps = Array.from(document.querySelectorAll('input[type="file"]'));
            const inpVCA = inps.find(i => (i.id && i.id.toLowerCase().includes("leitura")) || (i.name && i.name.toLowerCase().includes("leitura")) || (i.accept && (i.accept.includes("vca") || i.accept.includes("oma")))) || inps[0];
            if (inpVCA) {
                const arq = new File([dados.arquivoVCA.conteudo], dados.arquivoVCA.nome || "traced.vca", { type: "text/plain" });
                const dt = new DataTransfer();
                dt.items.add(arq);
                inpVCA.files = dt.files;
                inpVCA.dispatchEvent(new Event("change", { bubbles: true }));
                await esperar(400);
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
                    sArm.dispatchEvent(new Event("change", { bubbles: true }));
                    if (window.jQuery) window.jQuery(sArm).val(op.value).trigger("change");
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
        if (btnCalc) {
            await esperar(250);
            btnCalc.click();
            await esperar(350);
        }
        await abrirAbaMobile("Serviços");

        if (!ehHorus) {
            const selBraslab = async (aba, lista) => {
                const cods = Array.isArray(lista) ? lista.filter(Boolean) : (lista ? [lista] : []);
                if (cods.length === 0) return;

                const mapaTipo = aba.includes("TRATAMENTO") ? "T" : (aba.includes("COLORAÇÃO") ? "C" : "O");

                const acharIconeAba = () => {
                    // 1. Busca pelo onclick da Braslab (funciona mesmo fora da tela no carrossel)
                    const porOnclick = Array.from(document.querySelectorAll(`[onclick*="buscarServicos('${mapaTipo}'"], [onclick*='buscarServicos("${mapaTipo}"']`))
                        .find(e => !e.closest(".cloned"));
                    if (porOnclick) return porOnclick;

                    // 2. Busca pelas classes SVG originais
                    if (aba.includes("TRATAMENTO")) { const r = document.querySelector("rect.b3237caa-e4c2-48b7-b586-a500ad7c1440"); if (r) return r.closest("[onclick]") || r.closest("svg"); }
                    if (aba.includes("COLORAÇÃO")) { const p = document.querySelector("path.a2d83eae-812f-4330-8010-4f3a205c3946"); if (p) return p.closest("[onclick]") || p.closest("svg"); }
                    if (aba.includes("OUTROS")) { const p = document.querySelector("path.b72f2b9a-5a71-4e08-abbe-1a9fb681dbff"); if (p) return p.closest("[onclick]") || p.closest("svg"); }

                    // 3. Busca pelo texto da aba
                    const tx = Array.from(document.querySelectorAll("div,span,p,a,label,button")).find(e => e.children.length === 0 && (e.textContent || "").trim().toUpperCase().includes(aba));
                    return tx ? (tx.closest("[onclick]") || tx.parentElement?.querySelector("svg") || tx.parentElement?.parentElement?.querySelector("svg") || tx) : null;
                };

                let alvoAba = acharIconeAba();

                // Se estiver oculto no carrossel mobile, percorre todas as bolinhas de paginação (• •)
                if (!alvoAba || alvoAba.getBoundingClientRect().width === 0) {
                    const bolinhas = Array.from(document.querySelectorAll(".owl-dot, .slick-dots li, .slick-dots button, .swiper-pagination-bullet, [class*='dot'], [class*='bullet']")).filter(b => b.getBoundingClientRect().width > 0 && b.getBoundingClientRect().width < 35);
                    for (const b of bolinhas) {
                        b.click();
                        await esperar(300);
                        alvoAba = acharIconeAba();
                        if (alvoAba && alvoAba.getBoundingClientRect().width > 0) break;
                    }
                }

                if (!alvoAba) return;

                if (typeof alvoAba.click === "function") alvoAba.click();
                const rA = alvoAba.getBoundingClientRect();
                alvoAba.dispatchEvent(new MouseEvent("click", {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: rA.left + rA.width / 2,
                    clientY: rA.top + rA.height / 2
                }));

                for (const cS of cods) {
                    let ln = null;
                    for (let t = 0; t < 25; t++) {
                        await esperar(150);
                        ln = Array.from(document.querySelectorAll("tr")).find(tr => {
                            if (tr.getBoundingClientRect().width === 0) return false;
                            const th = (tr.querySelector("th,td")?.innerText || "").trim();
                            return th === cS || th.replace(/^0+/, "") === cS.replace(/^0+/, "");
                        });
                        if (ln) break;
                    }
                    if (ln) {
                        ln.scrollIntoView({ block: "center" });
                        await esperar(100);
                        const cel = ln.querySelector("td[id$='_Products']") || ln.lastElementChild;
                        const sM = cel?.querySelector("svg, [onclick], a, button") || cel;
                        if (sM) {
                            const rM = sM.getBoundingClientRect();
                            sM.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX: rM.left + rM.width / 2, clientY: rM.top + rM.height / 2 }));
                            if (typeof sM.click === "function") sM.click();
                            await esperar(400);
                        }
                    }
                }

                await esperar(150);
                const btnFechar = document.querySelector("#close_servicos, a.CloseModal, .CloseModal");
                if (btnFechar && btnFechar.getBoundingClientRect().width > 0) {
                    btnFechar.click();
                    await esperar(200);
                    return;
                }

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
                        await esperar(200);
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
        }
        const dPOD = dados.od?.dnpPerto || "", dPOE = dados.oe?.dnpPerto || "";
        if ((dados.medidas && (dados.medidas.dv || dados.medidas.ap || dados.medidas.af)) || dPOD || dPOE) {
            await abrirAbaMobile("Óptica");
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

        await abrirAbaMobile("Paciente");
        preencher("paciente", dados.cliente, false);
        preencher("medico", dados.medico, false);
        preencher("crm", dados.crm, false);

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

        const txObs = ehHorus ? dados.observacoesModelo : (dados.observacoesModelo || dados.condicoesAro || "");
        if (txObs) {
            await abrirAbaMobile("Obs.");
            const chkO = document.getElementById("obsCiente");
            if (chkO && !chkO.checked) {
                chkO.click();
                chkO.dispatchEvent(new Event("change", { bubbles: true }));
            }
            preencher("mensagem", txObs, true);
        }

        if (!ehHorus) {
            const chkD = document.getElementById("linhaDiferente");
            if (chkD && !chkD.checked) {
                chkD.click();
                chkD.checked = true;
                chkD.dispatchEvent(new Event("change", { bubbles: true }));
            }
        }

        await abrirAbaMobile("Receita");
        window.scrollTo({ top: 0, behavior: "smooth" });
        alert("✅ Pedido preenchido com sucesso!");
    } catch (e) {
        alert("❌ Erro ou nenhum talão copiado. Clique em 'Copiar Braslab' no sistema antes.");
    }
})();
