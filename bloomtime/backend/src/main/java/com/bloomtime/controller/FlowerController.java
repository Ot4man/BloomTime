package com.bloomtime.controller;

import com.bloomtime.dto.FlowerResponse;
import com.bloomtime.service.FlowerService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/flowers")
public class FlowerController {

    private final FlowerService flowerService;

    public FlowerController(FlowerService flowerService) {
        this.flowerService = flowerService;
    }

    @GetMapping
    public List<FlowerResponse> getAll() {
        return flowerService.findAll();
    }

    @GetMapping("/{id}")
    public FlowerResponse getById(@PathVariable Long id) {
        return flowerService.findById(id);
    }
}
